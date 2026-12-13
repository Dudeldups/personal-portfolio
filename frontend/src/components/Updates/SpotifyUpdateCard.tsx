import { useEffect, useState } from "react";
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  useReducedMotion,
} from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { FaSpotify } from "react-icons/fa6";
import {
  asLastKnown,
  getRecentSpotifyTrack,
  type RecentSpotifyTrack,
} from "../../api/spotify";
import { startPolling } from "./polling";
import { formatRelativeDate, initialState, type AsyncState } from "./utils";

const SpotifyUpdateCard = () => {
  const { t, i18n } = useTranslation();
  const [latestTrack, setLatestTrack] = useState<
    AsyncState<RecentSpotifyTrack>
  >(() => initialState<RecentSpotifyTrack>());

  useEffect(
    () =>
      startPolling({
        load: getRecentSpotifyTrack,
        onSuccess: (parsedTrack, awaitingRefresh) =>
          setLatestTrack((previous) => {
            // The first cached response starts a refresh. Wait for the short
            // follow-up before replacing a confirmed track with a fallback.
            if (awaitingRefresh && previous.data && !previous.data.stale)
              return previous;
            return {
              data: parsedTrack,
              isLoading: false,
              error: parsedTrack ? null : "empty",
            };
          }),
        isStale: (track) => track?.stale === true,
        onHidden: () => {
          const now = Date.now();
          setLatestTrack((previous) => {
            const data = asLastKnown(previous.data, now);
            return data ? { ...previous, data } : initialState();
          });
        },
        onError: () => {
          const now = Date.now();
          setLatestTrack((previous) => ({
            data: asLastKnown(previous.data, now),
            isLoading: false,
            error: "request-failed",
          }));
        },
      }),
    [],
  );

  const track = latestTrack.data;
  const playing = track?.isPlaying && !track.stale;
  const timestamp = track?.playedAt ?? track?.observedAt;

  const reduceMotion = useReducedMotion();
  const TRACK_TRANSITION = {
    duration: reduceMotion ? 0 : 0.35,
    ease: "easeOut",
  } as const;

  const status = !track
    ? "subtitle"
    : playing
      ? "nowPlaying"
      : track.stale
        ? "lastKnown"
        : "recentlyPlayed";
  return (
    <article className="feed">
      <h3>
        <FaSpotify aria-hidden="true" />
        {t("updates.spotify.title")}
      </h3>
      <div role="status">
        <p className="feed-status">
          {t("updates.spotify." + status)}
          {!playing && timestamp && (
            <>
              {" "}
              ·{" "}
              {track?.stale &&
                !track.playedAt &&
                t("updates.spotify.observedAt") + " "}
              <time dateTime={timestamp}>
                {formatRelativeDate(timestamp, i18n.language, t)}
              </time>
            </>
          )}
        </p>
        {latestTrack.isLoading ? (
          <p>{t("updates.loading")}</p>
        ) : !track ? (
          <p>
            {t(
              latestTrack.error === "empty"
                ? "updates.spotify.empty"
                : "updates.spotify.unavailable",
            )}
          </p>
        ) : (
          <>
            <LazyMotion features={domAnimation}>
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={track.url}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={TRACK_TRANSITION}
                >
                  <p className="payload">{track.title}</p>
                  <p className="detail">
                    {track.artists}
                    {track.album && " · " + track.album}
                  </p>
                </m.div>
              </AnimatePresence>
            </LazyMotion>
            <a href={track.url} target="_blank" rel="noopener noreferrer">
              {t("updates.spotify.link")} <span aria-hidden="true">↗</span>
            </a>
          </>
        )}
      </div>
    </article>
  );
};
export default SpotifyUpdateCard;
