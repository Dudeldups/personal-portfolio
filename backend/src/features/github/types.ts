export type GitHubUserResponse = {
  login?: string;
};

export type GitHubRepo = {
  id?: number;
  visibility?: string;
  full_name?: string;
  private?: boolean;
};

export type GitHubPushEvent = {
  type?: string;
  repo?: { name?: string; id?: number };
  payload?: { head?: string };
};

export type GitHubRepoCommit = {
  sha?: string;
  commit?: {
    message?: string;
    author?: {
      date?: string;
    };
    committer?: {
      date?: string;
    };
  };
};

export type LatestGitHubCommit = {
  message: string;
  repo: string;
  sha: string;
  committedAt: string;
  url: string | null;
  isPrivate: boolean;
};
