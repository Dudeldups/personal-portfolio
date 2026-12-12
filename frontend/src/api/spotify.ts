import { fetchJson } from "./fetchJson.ts";

export type RecentSpotifyTrack = {
  title: string;
  artists: string;
  album?: string;
  url: string;
  playedAt?: string;
  observedAt?: string;
  isPlaying: boolean;
  stale: boolean;
};

type ResponseData = Partial<RecentSpotifyTrack> & { status?: "empty" };

function timestamp(value: unknown) {
  return typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) <= Date.now() + 60_000
    ? value
    : undefined;
}

export function asLastKnown(track: RecentSpotifyTrack | null, now: number) {
  if (!track?.observedAt || now - Date.parse(track.observedAt) >= 86_400_000)
    return null;
  return { ...track, isPlaying: false, stale: true };
}

export function parseRecentSpotifyTrack(
  payload: ResponseData,
): RecentSpotifyTrack | null {
  if (payload?.status === "empty") return null;
  if (
    typeof payload?.title !== "string" ||
    typeof payload.artists !== "string" ||
    typeof payload.url !== "string" ||
    !/^https:\/\/open\.spotify\.com\/track\/[a-z\d]+\/?(?:[?#].*)?$/i.test(
      payload.url,
    )
  ) {
    throw new Error("Spotify response format is invalid");
  }

  return {
    title: payload.title,
    artists: payload.artists,
    album: typeof payload.album === "string" ? payload.album : undefined,
    url: payload.url,
    playedAt: timestamp(payload.playedAt),
    observedAt: timestamp(payload.observedAt),
    isPlaying: payload.isPlaying === true && !payload.stale,
    stale: payload.stale === true,
  };
}

export async function getRecentSpotifyTrack(signal?: AbortSignal) {
  return parseRecentSpotifyTrack(
    await fetchJson<ResponseData>("/api/spotify/recent-track", { signal }),
  );
}
