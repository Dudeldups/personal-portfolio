import { useEffect, useState } from "react";
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  useReducedMotion,
} from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { FiClock } from "react-icons/fi";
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
        onSuccess: (parsedTrack) =>
          setLatestTrack({
            data: parsedTrack,
            isLoading: false,
            error: parsedTrack ? null : "empty",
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

  const trackMotionKey = latestTrack.data
    ? [
        latestTrack.data.url,
        latestTrack.data.playedAt ?? "now-playing",
        latestTrack.data.isPlaying ? "playing" : "recent",
      ].join(":")
    : "empty";

  return (
    <article className="flex h-full min-w-0 flex-col rounded-3xl border border-light/10 bg-dark/50 p-6 wrap-anywhere shadow-sm shadow-dark-light backdrop-blur-md">
      <div className="flex items-start gap-3">
        <div className="rounded-full border border-light/12 bg-light/10 p-3">
          <FaSpotify className="size-5 text-accent" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-[0.2em] text-accent uppercase">
            {t("updates.spotify.title")}
          </p>
          <h3 className="text-2xl">{t("updates.spotify.subtitle")}</h3>
        </div>
      </div>

      <div role="status" className="mt-6 flex min-h-40 flex-1 flex-col">
        {latestTrack.isLoading ? (
          <p>{t("updates.loading")}</p>
        ) : latestTrack.data ? (
          <div className="flex flex-1 flex-col">
            <LazyMotion features={domAnimation}>
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={trackMotionKey}
                  initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
                  transition={TRACK_TRANSITION}
                >
                  <p className="text-xl font-bold text-white">
                    {latestTrack.data.title}
                  </p>
                  <p className="mt-3 text-base text-light/85">
                    {latestTrack.data.artists}
                  </p>

                  {latestTrack.data.album ? (
                    <p className="mt-2 text-sm text-light/70">
                      {latestTrack.data.album}
                    </p>
                  ) : null}
                </m.div>
              </AnimatePresence>
            </LazyMotion>

            <footer className="mt-auto pt-8">
              <div className="flex items-center gap-2 text-sm text-light/70">
                <FiClock className="size-4" />
                {playing ? (
                  <span>{t("updates.spotify.nowPlaying")}</span>
                ) : timestamp ? (
                  <span>
                    {latestTrack.data.stale && (
                      <>
                        {t("updates.spotify.lastKnown")} ·{" "}
                        {!latestTrack.data.playedAt &&
                          t("updates.spotify.observedAt") + " "}
                      </>
                    )}
                    <time dateTime={timestamp}>
                      {formatRelativeDate(timestamp, i18n.language, t)}
                    </time>
                  </span>
                ) : (
                  <span>
                    {t(
                      latestTrack.data.stale
                        ? "updates.spotify.lastKnown"
                        : "updates.spotify.recentlyPlayed",
                    )}
                  </span>
                )}
              </div>

              <a
                href={latestTrack.data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex text-sm font-bold text-primary underline decoration-transparent underline-offset-4 transition hover:decoration-primary"
              >
                {t("updates.spotify.link")}
              </a>
            </footer>
          </div>
        ) : (
          <p>
            {t(
              latestTrack.error === "empty"
                ? "updates.spotify.empty"
                : "updates.spotify.unavailable",
            )}
          </p>
        )}
      </div>
    </article>
  );
};

export default SpotifyUpdateCard;
