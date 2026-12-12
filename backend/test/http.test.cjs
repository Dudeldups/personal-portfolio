process.env.ACTIVITY_STATE_DIR = "";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { once } = require("node:events");
const request = global.fetch;

test("production cache policy, validators, headers and failures", async (t) => {
  const dist = fs.mkdtempSync(path.join(tmpdir(), "portfolio-http-"));
  t.after(() => fs.rmSync(dist, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dist, "assets/images"), { recursive: true });
  for (const file of [
    "index.html",
    "impressum.html",
    "datenschutz.html",
    "robots.txt",
    "sitemap.xml",
    "assets/app-abc_1234.js",
    "assets/app-abc-1234.css",
    "assets/images/avatar-abc_1234.js",
  ]) {
    fs.writeFileSync(path.join(dist, file), file);
  }
  Object.assign(process.env, {
    NODE_ENV: "production",
    FRONTEND_DIST_PATH: dist,
    SPOTIFY_LOCAL_SETUP: "true",
    GITHUB_ACCESS_TOKEN: "dummy",
    SPOTIFY_CLIENT_ID: "dummy",
    SPOTIFY_CLIENT_SECRET: "dummy",
    SPOTIFY_REFRESH_TOKEN: "dummy",
    SPOTIFY_LAST_KNOWN_FILE: "",
  });
  const upstream = t.mock.method(
    global,
    "fetch",
    async () => new Response("sensitive body", { status: 503 }),
  );
  const server = require("../dist/app").default.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const get = (url, headers) =>
    request(base + url, { headers, redirect: "manual" });
  for (const route of [
    "/",
    "/impressum",
    "/datenschutz",
    "/robots.txt",
    "/sitemap.xml",
    "/assets/images/avatar-abc_1234.js",
  ]) {
    const response = await get(route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-cache/);
    assert.equal(response.headers.get("last-modified"), null);
    assert.ok(response.headers.get("etag"));
    assert.equal(response.headers.get("x-powered-by"), null);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(
      response.headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    assert.equal(
      (
        await get(route, {
          "If-None-Match": response.headers.get("etag"),
          "Cache-Control": "max-age=0",
        })
      ).status,
      304,
    );
    assert.equal(
      (
        await get(route, {
          "If-Modified-Since": new Date().toUTCString(),
          "Cache-Control": "max-age=0",
        })
      ).status,
      200,
    );
  }
  for (const path of ["/assets/app-abc_1234.js", "/assets/app-abc-1234.css"]) {
    assert.equal(
      (await get(path)).headers.get("cache-control"),
      "public, max-age=31536000, immutable",
    );
  }
  const sameTime = new Date("2025-01-01T00:00:00Z");
  fs.utimesSync(path.join(dist, "index.html"), sameTime, sameTime);
  const validator = (await get("/")).headers.get("etag");
  fs.writeFileSync(path.join(dist, "index.html"), "new-index!");
  fs.utimesSync(path.join(dist, "index.html"), sameTime, sameTime);
  const release = await get("/", {
    "If-None-Match": validator,
    "Cache-Control": "max-age=0",
  });
  assert.equal(release.status, 200);
  assert.notEqual(release.headers.get("etag"), validator);
  assert.equal(await release.text(), "new-index!");
  assert.equal(upstream.mock.callCount(), 0);
  for (const [url, status] of Object.entries({
    "/health": 200,
    "/assets/missing.js": 404,
    "/missing": 404,
    "/api/missing": 404,
    "/api/spotify/login": 404,
    "/api/spotify/callback": 404,
    "/api/spotify/recent-track": 503,
    "/api/github/latest-commit": 502,
  })) {
    const result = await get(url);
    assert.equal(result.status, status, url);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.doesNotMatch(
      await result.text(),
      /sensitive body|dummy|Error:|dist[\\/]/,
    );
  }
  assert.equal(upstream.mock.callCount(), 2);
  const oldTag = (await get("/robots.txt")).headers.get("etag");
  fs.writeFileSync(path.join(dist, "robots.txt"), "new-robots");
  delete require.cache[require.resolve("../dist/app")];
  const next = require("../dist/app").default.listen(0, "127.0.0.1");
  t.after(() => next.close());
  await once(next, "listening");
  const asset = await request(
    "http://127.0.0.1:" + next.address().port + "/robots.txt",
    {
      headers: { "If-None-Match": oldTag, "Cache-Control": "max-age=0" },
    },
  );
  assert.equal(asset.status, 200);
  assert.notEqual(asset.headers.get("etag"), oldTag);
  assert.equal(await asset.text(), "new-robots");
});

test("Spotify rejects invalid expiry values", async (t) => {
  t.mock.method(global, "fetch", async () =>
    Response.json({ access_token: "mock", expires_in: "invalid" }),
  );
  const { refreshSpotifyAccessToken } = require("../dist/features/spotify/api");
  await assert.rejects(refreshSpotifyAccessToken(), { status: 401 });
  const {
    normalizeTrack,
  } = require("../dist/features/spotify/spotifySnapshot");
  assert.equal(
    normalizeTrack({
      title: {},
      artists: "demo",
      url: "https://open.spotify.com/track/1",
    }),
    null,
  );
});
