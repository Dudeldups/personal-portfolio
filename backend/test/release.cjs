/* Read-only HTTP checks. Feed requests are opt-in because they can trigger refreshes. */
const http = require("node:http");
const https = require("node:https");
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");

const [origin, mode = "check", file] = process.argv.slice(2);
let step = "arguments";
let failure = "request or parsing";

function check(ok, description) {
  if (!ok) {
    failure = description;
    throw new Error(description);
  }
}

async function get(path, status, headers = {}) {
  step = path;
  const url = new URL(path, origin);
  const client = url.protocol === "https:" ? https : http;
  const start = performance.now();
  // fetch may add Cache-Control: no-cache to a conditional request.
  const response = await new Promise((resolve, reject) => {
    const req = client.get(
      url,
      { headers, signal: AbortSignal.timeout(20000) },
      resolve,
    );
    req.on("error", reject);
  });
  const first = performance.now();
  const chunks = [];
  for await (const chunk of response) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const h = response.headers;
  console.log(
    path,
    response.statusCode,
    Math.round(first - start),
    Math.round(performance.now() - start),
    body.length,
  );
  check(response.statusCode === status, "unexpected status");
  if (mode !== "record") {
    if (url.protocol === "https:") {
      check(/^max-age=[1-9]\d*/i.test(h["strict-transport-security"]), "HSTS");
    }
    if (status !== 304) {
      check(
        !h["x-powered-by"] &&
          h["x-content-type-options"] === "nosniff" &&
          h["x-frame-options"] === "DENY" &&
          h["content-security-policy"]?.includes("frame-ancestors 'none'") &&
          h["referrer-policy"] === "strict-origin-when-cross-origin" &&
          h["permissions-policy"]?.includes("camera=()"),
        "security headers",
      );
    }
    if (path.startsWith("/api/") || path === "/health" || status >= 400) {
      check(
        h["cache-control"] === "no-store" && !Number(h.age),
        "cacheable response",
      );
      if (path.startsWith("/api/") || path === "/health")
        check(!h.etag, "API ETag");
    }
  }
  return { body, h };
}

async function main() {
  const url = new URL(origin);
  check(
    url.origin === origin &&
      (url.protocol === "https:" || origin === "http://127.0.0.1:4000"),
    "origin",
  );
  check(["record", "check", "feeds"].includes(mode), "mode");
  if (mode === "feeds") {
    const github = await get("/api/github/latest-commit", 200);
    const g = JSON.parse(github.body);
    check(
      typeof g.stale === "boolean" &&
        typeof g.isPrivate === "boolean" &&
        Number.isFinite(Date.parse(g.committedAt)),
      "GitHub schema",
    );
    check(
      Object.keys(g).sort().join() ===
        "committedAt,isPrivate,message,repo,sha,stale,url",
      "GitHub fields",
    );
    if (g.isPrivate || g.stale) {
      check(
        g.isPrivate &&
          g.message === "" &&
          g.sha === "" &&
          g.repo === "Private Repo" &&
          g.url === null,
        "GitHub redaction",
      );
    } else {
      check(
        /^[\w-]+\/[\w.-]+$/.test(g.repo) &&
          /^[a-f0-9]{7}$/i.test(g.sha) &&
          g.url.startsWith(
            "https://github.com/" + g.repo + "/commit/" + g.sha,
          ) &&
          /\/commit\/[a-f0-9]{40}$/i.test(g.url),
        "GitHub URL",
      );
    }
    console.log("GitHub stale", g.stale);
    const spotify = await get("/api/spotify/recent-track", 200);
    const s = JSON.parse(spotify.body);
    if (s.status !== "empty") {
      check(
        s.title &&
          s.artists &&
          /^https:\/\/open\.spotify\.com\/track\/[a-z0-9]+\/?$/i.test(s.url) &&
          Number.isFinite(Date.parse(s.observedAt)) &&
          typeof s.isPlaying === "boolean" &&
          (!s.stale ||
            (!s.isPlaying && Date.now() - Date.parse(s.observedAt) < 86400000)),
        "Spotify schema or stale status",
      );
    }
    console.log("Spotify empty", s.status === "empty", "stale", !!s.stale);
    return;
  }
  const record = mode === "record";
  const old = !record && file ? JSON.parse(readFileSync(file, "utf8")) : {};
  const current = {};
  for (const path of [
    "/",
    "/impressum",
    "/datenschutz",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    const { h, body } = await get(path, 200);
    const hash = createHash("sha256").update(body).digest("hex");
    check(h.etag, "missing ETag");
    current[path] = { hash, etag: h.etag };
    if (record) continue;
    const html = !path.includes(".");
    check(
      !h["last-modified"] &&
        h["cache-control"] === (html ? "no-cache" : "public, no-cache"),
      "revalidation",
    );
    if (html)
      check(
        body.includes(
          'rel="canonical" href="https://dudeldups.dev' + path + '"',
        ),
        "canonical",
      );
    const result = await get(path, 304, { "If-None-Match": h.etag });
    check(
      !result.body.length &&
        result.h.etag === h.etag &&
        result.h["cache-control"] === h["cache-control"],
      "304",
    );
    await get(path, 200, { "If-Modified-Since": new Date().toUTCString() });
    if (old[path] && old[path].hash !== hash) {
      const changed = await get(path, 200, { "If-None-Match": old[path].etag });
      check(
        changed.body.equals(body) && changed.h.etag !== old[path].etag,
        "release validator",
      );
    }
    if (path === "/") {
      const assets = new Set(
        body.toString().match(/\/assets\/[\w.-]+-[\w-]{8}\.(?:js|css)\b/g),
      );
      check(assets.size > 0, "missing assets");
      for (const asset of assets) {
        const bundle = await get(asset, 200);
        check(
          bundle.h["cache-control"] === "public, max-age=31536000, immutable" &&
            !bundle.h["content-type"]?.includes("html"),
          "asset response",
        );
      }
    }
  }
  if (record)
    return writeFileSync(file, JSON.stringify(current), {
      flag: "wx",
      mode: 0o600,
    });
  const health = await get("/health", 200);
  check(JSON.parse(health.body).ok === true, "unhealthy");
  await get("/assets/missing-12345678.js", 404);
  await get("/portfolio-missing-page", 404);
  await get("/api/missing", 404);
}

main().catch(() => {
  // Avoid printing JSON parse errors, response bodies or arbitrary headers.
  console.error("Release check failed at", step, failure);
  process.exitCode = 1;
});
