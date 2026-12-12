process.env.ACTIVITY_STATE_DIR = "";
const { test } = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env, {
  GITHUB_ACCESS_TOKEN: "test",
  SPOTIFY_CLIENT_ID: "test",
  SPOTIFY_CLIENT_SECRET: "test",
  SPOTIFY_REFRESH_TOKEN: "test",
});
const {
  createStaleWhileRevalidateCache,
  RefreshError,
} = require("../dist/utils/createStaleWhileRevalidateCache");
const { loadLatestCommit } = require("../dist/features/github/service");
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("cold reads and background reads share one refresh and expire at exact boundaries", async () => {
  let now = 0,
    calls = 0,
    finish;
  const cache = createStaleWhileRevalidateCache({
    ttlMs: 100,
    staleMs: 200,
    now: () => now,
    load: () => {
      calls++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  const first = Promise.all([cache.get(), cache.get()]);
  await flush();
  assert.equal(calls, 1);
  finish("one");
  assert.deepEqual(await first, Array(2).fill({ value: "one", stale: false }));
  now = 99;
  assert.equal((await cache.get()).stale, false);
  now++;
  for (let i = 0; i < 10; i++)
    assert.deepEqual(await cache.get(), { value: "one", stale: true });
  assert.equal(calls, 2);
  now = 300;
  const waiting = cache.get();
  finish("two");
  assert.deepEqual(await waiting, { value: "two", stale: false });
  assert.equal(calls, 2);
});

test("failures never extend stale data and Retry-After gates recovery", async () => {
  let now = 0,
    calls = 0;
  const cache = createStaleWhileRevalidateCache({
    ttlMs: 100,
    staleMs: 200,
    now: () => now,
    load: async () => {
      if (++calls === 2) throw new RefreshError(90000);
      return calls;
    },
  });
  await cache.get();
  now = 100;
  await cache.get();
  await flush();
  now = 299;
  assert.equal((await cache.get()).stale, true);
  now = 300;
  await assert.rejects(cache.get(), RefreshError);
  now = 90099;
  await assert.rejects(cache.get(), RefreshError);
  assert.equal(calls, 2);
  now++;
  assert.deepEqual(await cache.get(), { value: 3, stale: false });
});

const isRepoLookup = (url) => /\/repos\/demo\/[\w-]+$/.test(url);
const publicRepo = (url) =>
  Response.json({
    id: 1,
    visibility: "public",
    private: false,
    full_name: url.split("/repos/")[1],
  });

const sha = "a".repeat(40);
const date = "2026-10-01T10:00:00.000Z";
const commit = {
  sha,
  html_url: "https://example.org",
  commit: { message: "private details\nbody", author: { date } },
};

test("only currently public repositories may expose commit details from either feed", async (t) => {
  let visibility;
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    if (isRepoLookup(url)) return publicRepo(url);
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/user/repos"))
      return Response.json([
        {
          id: 1,
          visibility: "public",
          full_name: "demo/site",
          private: visibility,
        },
      ]);
    if (url.includes("/events"))
      return Response.json([
        {
          type: "PushEvent",
          repo: { id: 1, name: "demo/site" },
          public: true,
          created_at: date,
          payload: {
            head: sha,
            commits: [{ sha, message: "private details" }],
          },
        },
      ]);
    return Response.json([commit]);
  });
  for (visibility of [true, undefined, false, true]) {
    const result = await loadLatestCommit();
    if (visibility === false)
      assert.equal(result.url, "https://github.com/demo/site/commit/" + sha);
    else
      assert.deepEqual(result, {
        repo: "Private Repo",
        message: "",
        sha: "",
        url: null,
        isPrivate: true,
        committedAt: date,
      });
  }
});

test("repository scan limits concurrency and rejects invalid timestamps or upstream failures", async (t) => {
  let active = 0,
    peak = 0,
    calls = 0,
    mode = "ok";
  t.mock.method(global, "fetch", async (url) => {
    if (isRepoLookup(url)) return publicRepo(url);
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/events")) return Response.json([]);
    if (url.includes("/user/repos"))
      return Response.json(
        Array.from({ length: 30 }, (_, i) => ({
          id: i + 1,
          visibility: "public",
          full_name: "demo/site" + i,
          private: false,
        })),
      );
    calls++;
    peak = Math.max(peak, ++active);
    await flush();
    active--;
    if (mode === "limited")
      return new Response("sensitive", {
        status: 429,
        headers: { "Retry-After": "120" },
      });
    if (mode === "broken")
      return Response.json([
        { ...commit, commit: { author: { date: "bad" } } },
      ]);
    return Response.json([commit]);
  });
  assert.equal(
    (await loadLatestCommit()).url,
    "https://github.com/demo/site0/commit/" + sha,
  );
  assert.equal(calls, 25);
  assert.equal(peak, 4);
  mode = "broken";
  await assert.rejects(loadLatestCommit(), RefreshError);
  mode = "limited";
  await assert.rejects(
    loadLatestCommit(),
    (e) => e.retryAfterMs === 120000 && !e.message.includes("sensitive"),
  );
});

test("304 reuses a validated projection, changes replace it and visibility changes drop validators", async (t) => {
  let visibility = false,
    etag = '"one"',
    lastHeader;
  t.mock.method(global, "fetch", async (url, options) => {
    if (isRepoLookup(url)) return publicRepo(url);
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/events")) return Response.json([]);
    if (url.includes("/user/repos"))
      return Response.json([
        {
          id: 1,
          visibility: "public",
          full_name: "demo/site",
          private: visibility,
        },
      ]);
    lastHeader = options.headers["If-None-Match"];
    if (lastHeader === etag) return new Response(null, { status: 304 });
    return Response.json(
      [{ ...commit, commit: { message: etag, author: { date } } }],
      { headers: { etag } },
    );
  });
  const first = await loadLatestCommit();
  assert.equal(lastHeader, undefined);
  assert.deepEqual(await loadLatestCommit(), first);
  assert.equal(lastHeader, '"one"');
  etag = '"two"';
  assert.equal((await loadLatestCommit()).message, etag);
  visibility = true;
  assert.equal((await loadLatestCommit()).message, "");
  assert.equal(lastHeader, undefined);
});

test("a timed out GitHub request closes the scan at the shared deadline", async (t) => {
  const deadlines = [];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    const controller = new AbortController();
    deadlines.push({ ms, controller });
    return controller.signal;
  });
  t.mock.method(global, "fetch", async (_, { signal }) => {
    deadlines[0].controller.abort(new DOMException("timeout", "TimeoutError"));
    signal.throwIfAborted();
  });
  await assert.rejects(loadLatestCommit(), { name: "TimeoutError" });
  assert.deepEqual(
    deadlines.map((d) => d.ms),
    [10000, 5000],
  );
});

test("known visibility changes redact stale responses even if the remaining refresh fails", async (t) => {
  const { getLatestCommit } = require("../dist/features/github/service");
  let hidden = false,
    now = 100000;
  t.mock.method(Date, "now", () => now);
  t.mock.method(global, "fetch", async (url) => {
    if (isRepoLookup(url)) return publicRepo(url);
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/user/repos"))
      return Response.json([
        {
          id: 1,
          visibility: "public",
          full_name: "demo/site",
          private: hidden,
        },
      ]);
    if (url.includes("/events")) return Response.json([]);
    if (hidden) return new Response(null, { status: 503 });
    return Response.json([commit]);
  });
  const result = await getLatestCommit();
  assert.equal(result.isPrivate, false);
  now += require("../dist/utils/assertEnv").GITHUB_CACHE_TTL_MS;
  hidden = true;
  const firstStale = await getLatestCommit();
  assert.equal(firstStale.stale, true);
  assert.equal(firstStale.message, "");
  await flush();
  const fallback = await getLatestCommit();
  assert.equal(fallback.isPrivate, true);
  assert.equal(fallback.message, "");
  assert.equal(fallback.url, null);
});

test("an empty repository error never seeds a validator", async (t) => {
  let checks = 0;
  t.mock.method(global, "fetch", async (url, options) => {
    if (isRepoLookup(url)) return publicRepo(url);
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/user/repos"))
      return Response.json([
        {
          id: 1,
          visibility: "public",
          full_name: "demo/empty",
          private: false,
        },
        {
          id: 1,
          visibility: "public",
          full_name: "demo/active",
          private: false,
        },
      ]);
    if (url.includes("/events")) return Response.json([]);
    if (url.includes("/empty/")) {
      checks++;
      assert.equal(options.headers["If-None-Match"], undefined);
      return new Response(null, { status: 409, headers: { etag: '"error"' } });
    }
    return Response.json([commit]);
  });
  await loadLatestCommit();
  await loadLatestCommit();
  assert.equal(checks, 2);
});
test("PushEvent heads resolve authored branch commits, respect polling and recheck identity", async (t) => {
  const repo = {
    id: 8,
    full_name: "demo/branch",
    private: false,
    visibility: "public",
  };
  let now = 100000,
    polls = 0,
    current = repo,
    missing = false;
  t.mock.method(Date, "now", () => now);
  t.mock.method(global, "fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ login: "branches" });
    if (url.includes("/user/repos")) return Response.json([repo]);
    if (url.includes("/events")) {
      polls++;
      return Response.json(
        [{ type: "PushEvent", repo: { id: 8 }, payload: { head: sha } }],
        { headers: { "X-Poll-Interval": "120" } },
      );
    }
    if (isRepoLookup(url)) return Response.json(current);
    assert.match(url, /author=branches/);
    if (url.endsWith("&sha=" + sha))
      return missing
        ? new Response(null, { status: 422 })
        : Response.json([commit]);
    return Response.json([
      {
        ...commit,
        commit: { message: "main", author: { date: "2025-01-01" } },
      },
    ]);
  });
  assert.equal((await loadLatestCommit()).message, "private details");
  current = { ...repo, id: 9 };
  assert.equal((await loadLatestCommit()).message, "");
  current = { ...repo, visibility: "internal" };
  assert.equal((await loadLatestCommit()).isPrivate, true);
  assert.equal(polls, 1);
  now += 120000;
  current = repo;
  missing = true;
  assert.equal((await loadLatestCommit()).message, "main");
  assert.equal(polls, 2);
});

test("parallel failures keep the longest reset even if a 503 arrives first", async (t) => {
  t.mock.method(Date, "now", () => 100000);
  t.mock.method(global, "fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ login: "demo" });
    if (url.includes("/events")) return Response.json([]);
    if (url.includes("/user/repos"))
      return Response.json(
        ["a", "b", "c"].map((name) => ({
          full_name: "demo/" + name,
          private: true,
        })),
      );
    if (url.includes("/a/")) return new Response(null, { status: 503 });
    await flush();
    if (url.includes("/b/"))
      return new Response(null, {
        status: 403,
        headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "300" },
      });
    return new Response(null, {
      status: 429,
      headers: { "retry-after": new Date(400000).toUTCString() },
    });
  });
  await assert.rejects(loadLatestCommit(), { retryAfterMs: 300000 });
});

test("a rejected cold refresh releases every waiter and can recover", async () => {
  let now = 0,
    calls = 0;
  const cache = createStaleWhileRevalidateCache({
    ttlMs: 100,
    staleMs: 200,
    now: () => now,
    load: () => {
      if (++calls === 1) throw new Error("offline");
      return Promise.resolve(42);
    },
  });
  const requests = await Promise.allSettled(
    Array.from({ length: 50 }, () => cache.get()),
  );
  assert.ok(
    requests.every(
      (r) => r.status === "rejected" && r.reason instanceof RefreshError,
    ),
  );
  now = 29999;
  await assert.rejects(cache.get(), RefreshError);
  now++;
  assert.equal((await cache.get()).value, 42);
  assert.equal(calls, 2);
});
