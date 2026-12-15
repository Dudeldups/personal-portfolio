process.env.ACTIVITY_STATE_DIR = "";
// Run after npm run build with Playwright available on NODE_PATH and Chrome installed.
const { chromium } = require("playwright");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const path = require("node:path");

Object.assign(process.env, {
  NODE_ENV: "production",
  FRONTEND_DIST_PATH: path.resolve(__dirname, "../../frontend/dist"),
  GITHUB_ACCESS_TOKEN: "test",
  SPOTIFY_CLIENT_ID: "test",
  SPOTIFY_CLIENT_SECRET: "test",
  SPOTIFY_REFRESH_TOKEN: "test",
  SPOTIFY_LAST_KNOWN_FILE: "",
});

global.fetch = async (url) => {
  const request = String(url);
  if (request.endsWith("/user")) return Response.json({ login: "demo" });
  if (request.includes("/events")) return Response.json([]);
  if (request.endsWith("/repos/demo/site"))
    return Response.json({
      id: 1,
      full_name: "demo/site",
      private: false,
      visibility: "public",
    });
  if (request.includes("/user/repos"))
    return Response.json([
      {
        id: 1,
        visibility: "public",
        full_name: "demo/site",
        private: false,
        name: "site",
        owner: { login: "demo" },
      },
    ]);
  if (request.includes("/commits"))
    return Response.json([
      {
        sha: "a".repeat(40),
        html_url: "https://github.com/demo/site/commit/" + "a".repeat(40),
        commit: {
          message: "Browser test",
          author: { date: "2026-10-01T10:00:00Z" },
        },
      },
    ]);
  if (request.includes("/api/token"))
    return Response.json({ access_token: "mock", expires_in: 3600 });
  if (request.includes("currently-playing"))
    return new Response(null, { status: 204 });
  if (request.includes("recently-played")) return Response.json({ items: [] });
  throw Error("Unexpected request");
};

async function run() {
  const app = require("../dist/app").default;
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  const violations = new Set();
  async function checkWidth(page) {
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    assert.equal(
      overflow,
      0,
      `Horizontal overflow at ${page.viewportSize().width}px`,
    );
  }
  async function checkLayout(page) {
    await checkWidth(page);
    for (const name of ["DE – Deutsch", "EN – English"]) {
      await page.getByRole("button", { name, exact: true }).waitFor();
    }
    assert.equal(await page.locator("head title").count(), 1);
    assert.equal(
      await page.locator('link[rel="canonical"]').getAttribute("href"),
      "https://dudeldups.dev" + new URL(page.url()).pathname,
    );
    if (
      process.env.AXE_CORE &&
      [320, 1366].includes(page.viewportSize().width)
    ) {
      if (!(await page.evaluate(() => !!window.axe)))
        await page.evaluate(require(process.env.AXE_CORE).source);
      const failures = await page.evaluate(async () => {
        const { violations } = await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return violations.map(
          (v) => v.id + " " + v.nodes.map((n) => n.target.join(" ")).join(", "),
        );
      });
      for (const failure of failures) violations.add(failure);
    }
  }
  try {
    browser = await chromium.launch({ channel: "chrome" });
    console.log("Chrome", browser.version());
    for (const width of [1366, 1366, 1366, 375, 320, 768]) {
      const page = await browser.newPage({
        viewport: { width, height: 768 },
        locale: "en-US",
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.route("**/*", (route) =>
        route
          .request()
          .url()
          .startsWith(origin + "/")
          ? route.continue()
          : route.fulfill({ contentType: "application/javascript", body: "" }),
      );
      await page.addInitScript(() => {
        window.metrics = { cls: 0, blocking: 0 };
        window.interactions = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.interactionId) window.interactions.push(entry.duration);
          }
        }).observe({ type: "event", buffered: true, durationThreshold: 16 });
        for (const type of [
          "largest-contentful-paint",
          "layout-shift",
          "longtask",
        ]) {
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (type === "largest-contentful-paint")
                metrics.lcp = e.startTime;
              if (type === "layout-shift" && !e.hadRecentInput)
                metrics.cls += e.value;
              if (type === "longtask")
                metrics.blocking += Math.max(0, e.duration - 50);
            }
          }).observe({ type, buffered: true });
        }
      });
      await page.goto(origin);
      await page.getByText("Browser test").waitFor();
      await page.getByText("No recently played track available.").waitFor();
      await page.waitForTimeout(1500);
      console.log(
        width,
        await page.evaluate(() => ({
          ...metrics,
          fcp: performance.getEntriesByName("first-contentful-paint")[0]
            ?.startTime,
          ttfb: performance.getEntriesByType("navigation")[0].responseStart,
          bytes: performance
            .getEntriesByType("resource")
            .reduce((n, r) => n + r.encodedBodySize, 0),
          overflow: document.body.scrollWidth - innerWidth,
        })),
      );
      await checkLayout(page);
      await page.locator(".languages [lang=en][aria-pressed=true]").waitFor();
      await page.keyboard.press("Tab");
      await page.locator(".hero .topline > a:focus-visible").waitFor();
      assert.equal(
        await page
          .locator(".hero .topline")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgba(0, 0, 0, 0)",
      );
      assert.equal(
        await page.locator("#projects .preview img[loading=lazy]").count(),
        4,
      );
      assert.equal(
        await page.evaluate(() => {
          const ids = [...document.querySelectorAll("[id]")].map(
            (node) => node.id,
          );
          return new Set(ids).size === ids.length;
        }),
        true,
      );
      if (width >= 1024) {
        // Reduced motion starts at the project index. Navigate back from below.
        await page.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        await page.locator('nav a[href="#projects"]').focus();
      } else {
        assert.equal(
          await page.locator(".hero").evaluate((el) => el.offsetHeight),
          page.viewportSize().height,
        );
        await page.locator(".scroll-cue").focus();
      }
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => {
        const top = document
          .querySelector("#projects")
          .getBoundingClientRect().top;
        return (
          location.hash === "#projects" && top >= 0 && top < innerHeight / 4
        );
      });
      for (const image of await page.locator("#projects .preview img").all()) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((img) => img.decode());
        await image.click();
        await page.locator("dialog[open] img").evaluate((img) => img.decode());
        await page.keyboard.press("Escape");
      }
      await page.locator(".languages [lang=de]").click();
      await page.locator("html[lang=de]").waitFor();
      await checkLayout(page);
      if (width >= 1024) {
        const social = page.locator(".contact-links a:last-child");
        for (const gap of [6, 18, 6]) {
          await social.evaluate((link, gap) => {
            window.scrollBy(
              0,
              link.getBoundingClientRect().bottom + gap - innerHeight,
            );
          }, gap);
          const inView = gap >= 12;
          await social.waitFor({ state: inView ? "visible" : "hidden" });
          assert.equal(await page.locator(".quick-links").isVisible(), !inView);
          assert.ok(
            await page.locator(".contact-links a:first-child").isVisible(),
          );
        }
      }
      await page.locator('footer a[href="/impressum"]').click();
      await page
        .getByRole("heading", { name: "Impressum", exact: true })
        .waitFor();
      await page.locator("h1:focus").waitFor();
      await checkLayout(page);
      await page.locator('footer a[href="/datenschutz"]').click();
      await page
        .getByRole("heading", { name: "Datenschutzerklärung", exact: true })
        .waitFor();
      console.log(
        "max interaction (ms, threshold 16)",
        await page.evaluate(() =>
          window.interactions.length
            ? Math.max(...window.interactions)
            : "no sample",
        ),
      );
      await page.reload();
      await page.locator("html[lang=de]").waitFor();
      await page.locator("main h1").waitFor();
      await checkLayout(page);
      assert.deepEqual(errors, []);
      await page.close();
    }
    // Test motion separately. The reduced-motion checks above never reach
    // the rightmost position of the envelope.
    const tablet = await browser.newPage({
      viewport: { width: 768, height: 900 },
      reducedMotion: "no-preference",
    });
    tablet.setDefaultTimeout(5000);
    await tablet.route("https://**", (route) => route.abort());
    const oswald = Promise.withResolvers();
    await tablet.route("**/Oswald-VariableFont_wght.ttf", async (route) => {
      await oswald.promise;
      await route.continue();
    });
    await tablet.goto(origin, { waitUntil: "domcontentloaded" });
    await tablet.locator(".wordmark.fallback").waitFor();
    await checkWidth(tablet);
    oswald.resolve();
    await tablet.locator(".wordmark .initial").first().waitFor();
    await tablet.locator(".letter").evaluate((letter) => {
      const [sway] = letter.getAnimations();
      const { duration, delay } = sway.effect.getTiming();
      sway.pause();
      sway.currentTime = delay + duration;
    });
    for (const width of [320, 712, 768, 820, 1024, 1600]) {
      await tablet.setViewportSize({ width, height: 900 });
      await checkWidth(tablet);
    }
    // Keep the project index docked when resizing, including during a slide.
    const resize = (height) => tablet.setViewportSize({ width: 1440, height });
    const waitForIndex = (y) =>
      tablet.waitForFunction((target) => {
        const nav = document.querySelector(".hero .sections");
        return scrollY === target && getComputedStyle(nav).opacity === "1";
      }, y);
    await resize(720);
    await tablet.keyboard.press("ArrowDown");
    await waitForIndex(252);
    await resize(1200);
    await waitForIndex(420);
    await resize(720);
    await waitForIndex(252);
    await tablet.keyboard.press("ArrowUp");
    await tablet.waitForFunction(() => scrollY < 252);
    await resize(1200);
    await tablet.waitForFunction(() => scrollY === 0);
    await tablet.close();
    const visitor = await browser.newPage({
      locale: "de-DE",
      viewport: { width: 1024, height: 600 },
      // The simulated clock advances polling, but not the native animation timeline.
      reducedMotion: "reduce",
    });
    visitor.setDefaultTimeout(5000);
    await visitor.clock.install();
    let stale = true;
    let track = 1;
    await visitor.route("**/*", (route) => {
      const url = route.request().url();
      if (!url.startsWith(origin + "/"))
        return route.fulfill({
          contentType: "application/javascript",
          body: "",
        });
      if (url.endsWith("/api/github/latest-commit"))
        return route.fulfill({
          json: {
            isPrivate: true,
            repo: "Private Repo",
            message: "",
            sha: "",
            url: null,
            committedAt: "2026-10-01T10:00:00Z",
            stale,
          },
        });
      if (url.endsWith("/api/spotify/recent-track"))
        return route.fulfill({
          json: {
            title: track === 1 ? "Test audio" : "Next song",
            artists: "Test",
            url: "https://open.spotify.com/track/" + track,
            observedAt: new Date().toISOString(),
            isPlaying: !stale,
            stale,
          },
        });
      return route.continue();
    });
    await visitor.goto(origin + "/#updates");
    await visitor.getByText(/Letzter Commit/).locator("time").waitFor();
    assert.equal(await visitor.locator("#updates .feed img").count(), 0);
    await visitor.getByText("Test audio").waitFor();
    await visitor.locator(".languages [lang=de][aria-pressed=true]").waitFor();
    assert.equal(
      await visitor.locator('#updates a[href*="github.com"]').count(),
      0,
    );
    await visitor.getByText(/Zuletzt bekannter Titel/).waitFor();
    const time = visitor
      .locator("article")
      .filter({ hasText: "Test audio" })
      .locator("time");
    assert.ok(await time.getAttribute("datetime"));
    assert.doesNotMatch(await time.innerText(), /Zuletzt bekannter Titel/);
    await checkLayout(visitor);

    // Both endpoints can return a cached result while revalidating.
    async function pollBoth(ms) {
      await Promise.all([
        visitor.waitForResponse("**/api/github/latest-commit"),
        visitor.waitForResponse("**/api/spotify/recent-track"),
        visitor.clock.fastForward(ms),
      ]);
      await visitor.clock.runFor(100);
    }
    stale = false;
    await pollBoth(11500);
    await visitor.getByText(/privaten Repository/).waitFor();
    await visitor.getByText("Läuft gerade").waitFor();
    const feeds = visitor.locator("#updates .feed");
    const confirmed = await feeds.allInnerTexts();
    const title = await visitor.getByText("Test audio").elementHandle();
    stale = true;
    await pollBoth(60500);
    assert.deepEqual(await feeds.allInnerTexts(), confirmed);
    assert.ok(await title.evaluate((element) => element.isConnected));
    stale = false;
    track = 2;
    await pollBoth(11500);
    await visitor.getByText("Next song").waitFor();
    assert.equal(await feeds.first().innerText(), confirmed[0]);
    await visitor.close();
    assert.deepEqual([...violations], []);
  } finally {
    await browser?.close();
    server.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
