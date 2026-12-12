import { fetchJson } from "./fetchJson.ts";

export type LatestGithubCommit = {
  message: string;
  repo: string;
  committedAt: string;
  sha: string;
  url: string | null;
  isPrivate: boolean;
  stale: boolean;
};

export function parseLatestGithubCommit(
  payload: Partial<LatestGithubCommit>,
): LatestGithubCommit {
  if (
    typeof payload?.message !== "string" ||
    typeof payload.repo !== "string" ||
    typeof payload.committedAt !== "string" ||
    !Number.isFinite(Date.parse(payload.committedAt)) ||
    typeof payload.sha !== "string" ||
    typeof payload.isPrivate !== "boolean" ||
    (!payload.isPrivate &&
      (typeof payload.url !== "string" ||
        !/^https:\/\/github\.com\/[a-z\d-]+\/[a-z\d._-]+\/commit\/[a-f\d]{40}$/i.test(
          payload.url,
        )))
  ) {
    throw new Error("GitHub response format is invalid");
  }

  return {
    message: payload.isPrivate ? "" : payload.message,
    repo: payload.isPrivate ? "Private Repo" : payload.repo,
    committedAt: payload.committedAt,
    sha: payload.isPrivate ? "" : payload.sha,
    url: payload.isPrivate ? null : (payload.url ?? null),
    isPrivate: payload.isPrivate,
    stale: payload.stale === true,
  };
}

export async function getLatestGithubCommit(signal?: AbortSignal) {
  return parseLatestGithubCommit(
    await fetchJson<Partial<LatestGithubCommit>>("/api/github/latest-commit", {
      signal,
    }),
  );
}
