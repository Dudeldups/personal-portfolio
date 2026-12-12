import { rateLimitState } from "../../utils/activityState";
import { GITHUB_CACHE_TTL_MS } from "../../utils/assertEnv";
import {
  createStaleWhileRevalidateCache,
  RefreshError,
} from "../../utils/createStaleWhileRevalidateCache";
import { createGitHubClient } from "./api";
import type { GitHubRepo, LatestGitHubCommit } from "./types";

const REPO = /^[a-z\d-]+\/(?!\.{1,2}$)[a-z\d._-]+$/i;
const SCAN_LIMIT = 25;
const BATCH_SIZE = 4;

// Only a 304 may reuse a previous result. Replace the whole map after a complete scan.
type Validator = { etag: string; value: LatestGitHubCommit | null };
let validators = new Map<string, Validator>();
function isPublic(repo: GitHubRepo) {
  return (
    repo.private === false &&
    repo.visibility === "public" &&
    Number.isSafeInteger(repo.id)
  );
}

type Push = { id: number; head: string };
let feed: { login: string; nextPoll: number; push?: Push } | undefined;

async function latestPush(
  client: ReturnType<typeof createGitHubClient>,
  login: string,
) {
  if (feed?.login === login && Date.now() < feed.nextPoll) return feed.push;

  let nextPoll = 0;
  let push: Push | undefined;
  for (let page = 1; page <= 3; page++) {
    const { events, pollSeconds } = await client.events(login, page);
    if (Number.isSafeInteger(pollSeconds) && pollSeconds > 0)
      nextPoll = Math.max(nextPoll, Date.now() + pollSeconds * 1000);
    for (const event of events) {
      const id = event.repo?.id;
      const head = event.payload?.head;
      if (
        event.type === "PushEvent" &&
        typeof id === "number" &&
        Number.isSafeInteger(id) &&
        typeof head === "string" &&
        /^[a-f\d]{40}$/i.test(head) &&
        !/^0+$/.test(head)
      ) {
        push = { id, head };
        break;
      }
    }
    if (push || events.length < 100) break;
  }
  feed = { login, nextPoll, push };
  return push;
}

function privateCommit(committedAt: string): LatestGitHubCommit {
  return {
    committedAt,
    isPrivate: true,
    message: "",
    repo: "Private Repo",
    sha: "",
    url: null,
  };
}

function toCommit(
  repo: string,
  isPublic: boolean,
  date?: string,
  sha?: string,
  message?: string,
): LatestGitHubCommit | null {
  if (typeof date !== "string" || !Number.isFinite(Date.parse(date)))
    return null;
  if (!isPublic) return privateCommit(new Date(date).toISOString());
  if (
    typeof sha !== "string" ||
    !/^[a-f\d]{40}$/i.test(sha) ||
    typeof message !== "string"
  )
    return null;
  return {
    committedAt: new Date(date).toISOString(),
    isPrivate: false,
    repo,
    sha: sha.slice(0, 7),
    message: message.split("\n", 1)[0].slice(0, 500),
    url: `https://github.com/${repo}/commit/${sha}`,
  };
}

export async function loadLatestCommit(): Promise<LatestGitHubCommit> {
  const client = createGitHubClient();
  try {
    const { login } = await client.user();
    if (typeof login !== "string" || !/^[a-z\d-]+$/i.test(login))
      throw new RefreshError();
    const repos = (await client.repos()).slice(0, 100);
    const push = await latestPush(client, login);
    const candidates: LatestGitHubCommit[] = [];
    const nextValidators = new Map<string, Validator>();
    const selected: { repo: GitHubRepo; head?: string }[] = repos
      .slice(0, SCAN_LIMIT)
      .map((repo) => ({ repo }));
    // PushEvent no longer includes commits. Query the pushed branch with the
    // same author filter, never publish the historical event itself.
    const pushed = push && repos.find((repo) => repo.id === push.id);
    if (pushed) selected.push({ repo: pushed, head: push.head });
    for (let i = 0; i < selected.length; i += BATCH_SIZE) {
      const batch = selected.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async ({ repo, head }) => {
          const name = repo.full_name;
          if (typeof name !== "string" || !REPO.test(name))
            throw new RefreshError();
          const key = [login, repo.id, name, isPublic(repo), head].join(":");
          const previous = validators.get(key);
          const result = await client.commits(
            name,
            login,
            previous?.etag,
            head,
          );
          if (result.unchanged) {
            if (!previous) throw new RefreshError();
            nextValidators.set(key, previous);
            return previous.value;
          }
          const { latest, etag } = result;
          if (!latest) {
            if (etag) nextValidators.set(key, { etag, value: null });
            return null;
          }
          const date =
            latest.commit?.committer?.date ?? latest.commit?.author?.date;
          const candidate = toCommit(
            name,
            isPublic(repo),
            date,
            latest.sha,
            latest.commit?.message,
          );
          if (!candidate) throw new RefreshError();
          if (etag) nextValidators.set(key, { etag, value: candidate });
          return candidate;
        }),
      );
      // A quick 5xx must not hide a sibling's longer rate-limit reset.
      let delay = -1;
      for (const result of results) {
        if (result.status === "rejected") {
          const error = result.reason;
          delay = Math.max(
            delay,
            error instanceof RefreshError ? error.retryAfterMs : 0,
          );
        } else if (result.value) candidates.push(result.value);
      }
      if (delay >= 0) throw new RefreshError(delay);
    }

    if (!candidates.length) throw new RefreshError();
    const latest = candidates.reduce((a, b) =>
      Date.parse(a.committedAt) >= Date.parse(b.committedAt) ? a : b,
    );
    // Visibility or ownership can change between listing and reading commits.
    if (!latest.isPrivate) {
      const current = await client.repo(latest.repo);
      const original = repos.find((repo) => repo.full_name === latest.repo);
      if (
        !isPublic(current) ||
        current.id !== original?.id ||
        current.full_name !== latest.repo
      ) {
        validators.clear();
        return privateCommit(latest.committedAt);
      }
    }
    validators = nextValidators;
    return latest;
  } finally {
    client.close();
  }
}

const cache = createStaleWhileRevalidateCache({
  ttlMs: GITHUB_CACHE_TTL_MS,
  rateLimit: rateLimitState("github.retry"),
  staleMs: 300_000,
  load: loadLatestCommit,
});

export async function getLatestCommit() {
  const { value, stale } = await cache.get();
  // Once the visibility check expires, only the timestamp may be reused.
  return stale
    ? { ...privateCommit(value.committedAt), stale }
    : { ...value, stale };
}
