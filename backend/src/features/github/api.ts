import { GITHUB_ACCESS_TOKEN } from "../../utils/assertEnv";
import { RefreshError } from "../../utils/createStaleWhileRevalidateCache";
import type {
  GitHubPushEvent,
  GitHubRepo,
  GitHubRepoCommit,
  GitHubUserResponse,
} from "./types";

export function createGitHubClient() {
  const controller = new AbortController();
  const deadline = AbortSignal.timeout(10_000);

  async function request(path: string, etag?: string) {
    const response = await fetch("https://api.github.com" + path, {
      signal: AbortSignal.any([
        controller.signal,
        deadline,
        AbortSignal.timeout(5000),
      ]),
      redirect: "error",
      headers: {
        ...(etag ? { "If-None-Match": etag } : {}),
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${GITHUB_ACCESS_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (response.status === 304 && etag) return response;
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (
        ([404, 409].includes(response.status) && path.includes("/commits?")) ||
        (response.status === 422 &&
          path.includes("&sha=") &&
          !response.headers.has("retry-after"))
      ) {
        // Empty repositories and repositories removed during a scan have no usable history.
        return response;
      }
      const reset =
        response.headers.get("x-ratelimit-remaining") === "0"
          ? Number(response.headers.get("x-ratelimit-reset")) * 1000 -
            Date.now()
          : 0;
      const raw = response.headers.get("retry-after") ?? "";
      const retry = /^\d+$/.test(raw)
        ? Number(raw) * 1000
        : Date.parse(raw) - Date.now();
      const delay = Math.max(
        response.status === 429 || response.status === 403 ? 60_000 : 0,
        Number.isSafeInteger(reset) ? reset : 0,
        Number.isSafeInteger(retry) ? retry : 0,
      );
      throw new RefreshError(delay);
    }
    return response;
  }

  async function list<T>(response: Response) {
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new RefreshError();
    return data as T[];
  }

  return {
    close: () => controller.abort(),
    user: async (): Promise<GitHubUserResponse> =>
      (await request("/user")).json(),
    events: async (login: string, page: number) => {
      const response = await request(
        `/users/${login}/events?per_page=100&page=${page}`,
      );
      return {
        events: await list<GitHubPushEvent>(response),
        pollSeconds: Number(response.headers.get("x-poll-interval")),
      };
    },
    repo: async (name: string): Promise<GitHubRepo> =>
      (await request(`/repos/${name}`)).json(),
    repos: async () =>
      list<GitHubRepo>(await request("/user/repos?sort=pushed&per_page=100")),
    commits: async (
      repo: string,
      login: string,
      etag?: string,
      head?: string,
    ) => {
      const response = await request(
        `/repos/${repo}/commits?author=${login}&per_page=1${head ? "&sha=" + head : ""}`,
        etag,
      );
      if (response.status === 304) return { unchanged: true } as const;
      const commits = response.ok ? await list<GitHubRepoCommit>(response) : [];
      return {
        unchanged: false,
        latest: commits[0],
        etag: response.ok ? response.headers.get("etag") : null,
      } as const;
    },
  };
}
