const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
} = require("node:fs");
const { createServer } = require("node:http");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

test("one-time local setup stores the grant, closes setup and resumes playback requests", async (t) => {
  const cwd = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), "portfolio-spotify-"));
  process.chdir(dir);
  t.after(() => {
    process.chdir(cwd);
    unlinkSync(join(dir, ".env"));
    rmdirSync(dir);
  });
  const server = createServer().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api/spotify";
  Object.assign(process.env, {
    NODE_ENV: "development",
    SPOTIFY_LOCAL_SETUP: "save",
    SPOTIFY_REDIRECT_URI: base + "/callback",
    GITHUB_ACCESS_TOKEN: "dummy",
    SPOTIFY_CLIENT_ID: "dummy",
    SPOTIFY_CLIENT_SECRET: "dummy",
    SPOTIFY_REFRESH_TOKEN: "old",
    SPOTIFY_LAST_KNOWN_FILE: "",
    ACTIVITY_STATE_DIR: "",
  });
  const seed =
    "# keep\r\nSPOTIFY_CLIENT_ID=dummy\r\nSPOTIFY_REFRESH_TOKEN=old\r\n";
  writeFileSync(".env", seed + "SPOTIFY_LOCAL_SETUP=save\r\n");
  server.on("request", require("../dist/app").default);
  const request = global.fetch;
  const upstream = t.mock.method(global, "fetch", async (url, options) => {
    if (url.endsWith("/api/token")) {
      if (options.body.get("grant_type") === "authorization_code")
        return Response.json({ refresh_token: "new-grant" });
      assert.equal(options.body.get("refresh_token"), "new-grant");
      return Response.json({ access_token: "access", expires_in: 3600 });
    }
    if (url.includes("currently-playing"))
      return new Response(null, { status: 204 });
    return Response.json({ items: [] });
  });
  const login = () => request(base + "/login", { redirect: "manual" });
  const track = () => request(base + "/recent-track");
  assert.equal((await track()).status, 503);
  assert.equal(upstream.mock.callCount(), 0);
  const redirect = await login();
  const state = new URL(redirect.headers.get("location")).searchParams.get(
    "state",
  );
  const cookie = redirect.headers.get("set-cookie").split(";")[0];
  const success = await request(base + "/callback?code=test&state=" + state, {
    headers: { cookie },
  });
  assert.equal(success.status, 200);
  assert.doesNotMatch(await success.text(), /new-grant/);
  assert.equal(readFileSync(".env", "utf8"), seed.replace("old", "new-grant"));
  assert.equal((await login()).status, 404);
  assert.deepEqual(await (await track()).json(), { status: "empty" });
});
