const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");

Object.assign(process.env, {
  GITHUB_ACCESS_TOKEN: "test",
  SPOTIFY_CLIENT_ID: "test",
  SPOTIFY_CLIENT_SECRET: "test",
  SPOTIFY_REFRESH_TOKEN: "original",
  SPOTIFY_LAST_KNOWN_FILE: "",
  ACTIVITY_STATE_DIR: "",
});

test("one shared retry on player 401, encrypted rotation, restart, revocation and new authorization", async (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "activity-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  process.env.ACTIVITY_STATE_DIR = dir;
  let refreshes = [],
    players = 0,
    revoked = false;
  t.mock.method(global, "fetch", async (url, options) => {
    if (url.includes("/api/token")) {
      refreshes.push(options.body.get("refresh_token"));
      if (revoked)
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      return Response.json({
        access_token: "access",
        expires_in: 3600,
        ...(refreshes.length === 1 ? { refresh_token: "replacement" } : {}),
      });
    }
    players++;
    return new Response(null, { status: 401 });
  });
  const { getSpotifyRecentTrack } = require("../dist/features/spotify/service");
  const results = await Promise.all(
    Array.from({ length: 20 }, getSpotifyRecentTrack),
  );
  assert.ok(results.every((r) => r.status === "unavailable"));
  assert.equal(players, 2);
  assert.deepEqual(refreshes, ["original", "replacement"]);
  const file = path.join(dir, "spotify.auth");
  assert.doesNotMatch(
    fs.readFileSync(file, "utf8"),
    /replacement|original|access/,
  );
  if (process.platform !== "win32")
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  function restart() {
    for (const name of [
      "features/spotify/api",
      "features/spotify/refreshToken",
      "utils/assertEnv",
    ])
      delete require.cache[require.resolve("../dist/" + name)];
    return require("../dist/features/spotify/api").refreshSpotifyAccessToken;
  }
  revoked = true;
  await assert.rejects(restart()(), { status: 400 });
  assert.equal(refreshes[2], "replacement");
  await assert.rejects(restart()(), { status: 401 });
  assert.equal(refreshes.length, 3);
  process.env.SPOTIFY_REFRESH_TOKEN = "renewed";
  revoked = false;
  await restart()();
  assert.equal(refreshes[3], "renewed");
});

test("GitHub rate limit survives recreation up to the exact boundary", async (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "rate-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  process.env.ACTIVITY_STATE_DIR = dir;
  const { rateLimitState } = require("../dist/utils/activityState");
  const {
    createStaleWhileRevalidateCache,
    RefreshError,
  } = require("../dist/utils/createStaleWhileRevalidateCache");
  let now = 100000,
    calls = 0;
  t.mock.method(Date, "now", () => now);
  const create = () =>
    createStaleWhileRevalidateCache({
      ttlMs: 500,
      staleMs: 1000,
      rateLimit: rateLimitState("github.retry"),
      load: async () => {
        if (++calls === 1) throw new RefreshError(120000);
        return "recovered";
      },
    });
  await assert.rejects(create().get());
  now += 119999;
  const next = create();
  await assert.rejects(next.get());
  assert.equal(calls, 1);
  now++;
  assert.equal((await next.get()).value, "recovered");
});
