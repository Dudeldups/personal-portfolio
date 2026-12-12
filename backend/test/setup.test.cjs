process.env.ACTIVITY_STATE_DIR = "";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const request = global.fetch;

test("local OAuth requires an unexpired matching browser state and consumes it once", async (t) => {
  const server = http.createServer().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const callback = base + "/api/spotify/callback";
  Object.assign(process.env, {
    NODE_ENV: "development",
    SPOTIFY_LOCAL_SETUP: "true",
    SPOTIFY_REDIRECT_URI: callback,
    GITHUB_ACCESS_TOKEN: "dummy",
    SPOTIFY_CLIENT_ID: "dummy",
    SPOTIFY_CLIENT_SECRET: "dummy",
    SPOTIFY_REFRESH_TOKEN: "",
    SPOTIFY_LAST_KNOWN_FILE: "",
  });
  server.on("request", require("../dist/app").default);
  const upstream = t.mock.method(global, "fetch", async () =>
    Response.json({ refresh_token: "<test>" }),
  );
  const login = async () => {
    const response = await request(base + "/api/spotify/login", {
      redirect: "manual",
    });
    assert.equal(response.status, 302);
    const cookie = response.headers.get("set-cookie");
    assert.match(cookie, /HttpOnly/);
    const state = new URL(response.headers.get("location")).searchParams.get(
      "state",
    );
    return () =>
      request(callback + "?code=test&state=" + state, {
        headers: { cookie: cookie.split(";")[0] },
      });
  };
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now);
  const expired = await login();
  clock.mock.mockImplementation(() => now + 600000);
  assert.equal((await expired()).status, 400);
  const complete = await login();
  assert.equal((await request(callback + "?code=test")).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  const success = await complete();
  assert.equal(success.status, 200);
  assert.match(success.headers.get("content-type"), /text\/plain/);
  assert.equal(success.headers.get("cache-control"), "no-store");
  assert.equal((await complete()).status, 400);
  assert.equal(upstream.mock.callCount(), 1);
});
