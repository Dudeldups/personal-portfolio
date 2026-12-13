import { test } from "node:test";
import assert from "node:assert/strict";
import { githubActivity, parseLatestGithubCommit } from "../src/api/github.ts";
import { asLastKnown, parseRecentSpotifyTrack } from "../src/api/spotify.ts";
import { fetchJson } from "../src/api/fetchJson.ts";

test("the browser rejects invalid dates and untrusted links and hides private fields", () => {
  const commit = {
    committedAt: "2026-10-01T10:00:00Z", message: "subject", repo: "demo/site",
    sha: "aaaaaaa", isPrivate: false, url: "https://github.com/demo/site/commit/" + "a".repeat(40),
  };
  assert.equal(parseLatestGithubCommit(commit).url, commit.url);
  assert.throws(() => parseLatestGithubCommit({ ...commit, committedAt: "invalid" }));
  assert.throws(() => parseLatestGithubCommit({ ...commit, url: "https://example.org" }));
  assert.equal(parseLatestGithubCommit({ ...commit, isPrivate: true }).message, "");
  assert.equal(parseLatestGithubCommit({ ...commit, isPrivate: true }).url, null);
  assert.throws(() => parseRecentSpotifyTrack({ title: "title", artists: "artist", url: "https://example.org" }));
  assert.equal(parseRecentSpotifyTrack({ status: "empty" }), null);
});

test("GitHub keeps the private notice across refreshes only for the same confirmed private commit", () => {
  const commit = parseLatestGithubCommit({
    committedAt: "2026-10-01T10:00:00Z", message: "subject", repo: "demo/site",
    sha: "aaaaaaa", isPrivate: false, url: "https://github.com/demo/site/commit/" + "a".repeat(40),
  });
  const hidden = parseLatestGithubCommit({ ...commit, isPrivate: true });
  const stale = { ...hidden, stale: true };
  const known = githubActivity(hidden, null);
  const refreshing = githubActivity(stale, known);
  assert.equal(known.showPrivateNotice, true);
  assert.equal(refreshing.showPrivateNotice, true);
  assert.equal(githubActivity(stale, refreshing).showPrivateNotice, true);
  assert.equal(githubActivity(stale, null).showPrivateNotice, false);
  assert.equal(githubActivity({ ...stale, committedAt: "2026-10-02T10:00:00Z" }, known).showPrivateNotice, false);
  const published = githubActivity(commit, known);
  assert.equal(published.showPrivateNotice, false);
  const redacted = githubActivity(stale, published);
  assert.equal(redacted.showPrivateNotice, false);
  assert.equal(redacted.message, "");
  assert.equal(redacted.url, null);
});

test("stale playback cannot be live and browser fallback expires at 24 hours", () => {
  const observedAt = "2020-01-01T00:00:00Z";
  const track = parseRecentSpotifyTrack({
    title: "Song", artists: "Demo", url: "https://open.spotify.com/track/1",
    isPlaying: true, stale: true, observedAt, playedAt: "invalid", album: {},
  });
  assert.equal(track.isPlaying, false);
  assert.equal(track.album, undefined);
  assert.equal(track.playedAt, undefined);
  assert.ok(asLastKnown(track, Date.parse(observedAt) + 86399999));
  assert.equal(asLastKnown(track, Date.parse(observedAt) + 86400000), null);
});

test("request deadline covers the body and cancellation still propagates", async t => {
  const timer = new AbortController();
  t.mock.method(AbortSignal, "timeout", delay => {
    assert.equal(delay, 12000);
    return timer.signal;
  });
  t.mock.method(globalThis, "fetch", async (_, init) => {
    assert.equal(init.cache, "no-store");
    return { ok: true, json: () => new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => reject(init.signal.reason));
    }) };
  });
  const caller = new AbortController();
  const first = fetchJson("/", { signal: caller.signal });
  const second = fetchJson("/");
  await Promise.resolve();
  caller.abort();
  timer.abort(new DOMException("timeout", "TimeoutError"));
  await assert.rejects(first, { name: "AbortError" });
  await assert.rejects(second, { name: "TimeoutError" });
});
