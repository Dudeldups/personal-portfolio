import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiGithub } from "react-icons/fi";
import { startPolling } from "./polling";
import {
  getLatestGithubCommit,
  githubActivity,
  type GithubActivity,
} from "../../api/github";
import { formatRelativeDate, initialState, type AsyncState } from "./utils";

const REFRESH_INTERVAL_MS = 60_000;

const GithubUpdateCard = () => {
  const { t, i18n } = useTranslation();
  const [latestCommit, setLatestCommit] = useState<AsyncState<GithubActivity>>(
    () => initialState<GithubActivity>(),
  );

  useEffect(
    () =>
      startPolling({
        load: getLatestGithubCommit,
        intervalMs: REFRESH_INTERVAL_MS,
        followUpMs: 11_000,
        isStale: (commit) => commit.stale,
        onSuccess: (commit) =>
          setLatestCommit((previous) => ({
            data: githubActivity(commit, previous.data),
            isLoading: false,
            error: null,
          })),
        onError: () =>
          setLatestCommit({
            data: null,
            isLoading: false,
            error: "request-failed",
          }),
        onHidden: () =>
          setLatestCommit((previous) =>
            previous.data?.showPrivateNotice ? previous : initialState(),
          ),
      }),
    [],
  );

  const commit = latestCommit.data;
  return (
    <article className="feed">
      <h3>
        <FiGithub aria-hidden="true" />
        {t("updates.github.title")}
      </h3>
      <div role="status">
        <p className="feed-status">
          {t(
            commit?.stale ? "updates.github.stale" : "updates.github.subtitle",
          )}
          {commit && (
            <>
              {" "}
              ·{" "}
              <time dateTime={commit.committedAt}>
                {formatRelativeDate(commit.committedAt, i18n.language, t)}
              </time>
            </>
          )}
        </p>
        {latestCommit.isLoading ? (
          <p>{t("updates.loading")}</p>
        ) : !commit ? (
          <p>{t("updates.errors.request-failed")}</p>
        ) : commit.isPrivate ? (
          commit.showPrivateNotice && (
            <>
              <p>{t("updates.github.privateRepo")}</p>
              <img
                src="/assets/images/alright_then_keep_your_secrets_meme.webp"
                alt={t("updates.github.privateRepoImageAlt")}
                width={300}
                height={225}
                loading="lazy"
                className="mt-4 w-full max-w-[26rem]"
              />
            </>
          )
        ) : (
          <>
            <p className="payload">{commit.message}</p>
            <p className="detail font-mono">
              {commit.repo} · {commit.sha}
            </p>
            {commit.url && (
              <a href={commit.url} target="_blank" rel="noopener noreferrer">
                {t("updates.github.link")} <span aria-hidden="true">↗</span>
              </a>
            )}
          </>
        )}
      </div>
    </article>
  );
};
export default GithubUpdateCard;
