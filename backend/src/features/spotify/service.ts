import { rateLimitState } from "../../utils/activityState";
import { SPOTIFY_CACHE_TTL_MS } from "../../utils/assertEnv";
import { createSpotifyCache, type SpotifyCacheResult } from "./spotifyCache";
import {
  loadSpotifySnapshot,
  saveSpotifySnapshot,
  normalizeTrack,
  MAX_SNAPSHOT_AGE_MS,
  type SpotifySnapshot,
} from "./spotifySnapshot";
import {
  getSpotifyCurrentlyPlaying,
  getSpotifyRecentlyPlayed,
  refreshSpotifyAccessToken,
  SpotifyRequestError,
} from "./api";
import type {
  SpotifyCurrentlyPlayingResponse,
  SpotifyRecentTrack,
  SpotifyRecentTrackResponse,
} from "./types";

function mapTrack(
  track: SpotifyCurrentlyPlayingResponse["item"],
  isPlaying: boolean,
  playedAt?: string,
): SpotifyRecentTrack | null {
  if (!track || !Array.isArray(track.artists)) return null;
  const normalized = normalizeTrack({
    title: track.name,
    artists: track.artists
      .map((artist) => artist?.name)
      .filter((name) => typeof name === "string" && name.trim())
      .join(", "),
    url: track.external_urls?.spotify,
    album: track.album?.name,
    playedAt,
  });
  if (!normalized) return null;
  return {
    title: normalized.title,
    artists: normalized.artists,
    url: normalized.url,
    album: normalized.album,
    playedAt: normalized.playedAt,
    isPlaying,
  };
}

function mapSpotifyRecentTrack(payload: SpotifyRecentTrackResponse) {
  if (!Array.isArray(payload?.items))
    throw new SpotifyRequestError("recent track", 502);
  const [item] = payload.items;
  return mapTrack(item?.track, false, item?.played_at);
}

function mapSpotifyCurrentlyPlayingTrack(
  payload: SpotifyCurrentlyPlayingResponse | null,
) {
  if (
    payload?.is_playing !== true ||
    payload.currently_playing_type !== "track"
  )
    return null;
  return mapTrack(payload.item, true);
}

async function loadRecentTrack(): Promise<SpotifyRecentTrack | null> {
  const accessToken = await getAccessToken();
  const currentlyPlayingPayload = await getSpotifyCurrentlyPlaying(accessToken);
  const currentlyPlayingTrack = mapSpotifyCurrentlyPlayingTrack(
    currentlyPlayingPayload,
  );

  if (currentlyPlayingTrack) {
    return currentlyPlayingTrack;
  }

  const payload = await getSpotifyRecentlyPlayed(accessToken);

  return mapSpotifyRecentTrack(payload);
}

let token: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return token.value;
  const result = await refreshSpotifyAccessToken();
  token = {
    value: result.access_token,
    expiresAt: Date.now() + Math.max(0, (result.expires_in - 60) * 1000),
  };
  return token.value;
}

const snapshotFile = process.env.SPOTIFY_LAST_KNOWN_FILE?.trim() || undefined;

const initialSnapshot = loadSpotifySnapshot(snapshotFile);
let expiryTimer: NodeJS.Timeout | undefined;
function scheduleSnapshotExpiry(snapshot: SpotifySnapshot) {
  if (!snapshotFile) return;
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = setTimeout(
    () => {
      const existing = loadSpotifySnapshot(snapshotFile);
      if (existing) scheduleSnapshotExpiry(existing);
    },
    Math.max(1, snapshot.fetchedAt + MAX_SNAPSHOT_AGE_MS - Date.now()),
  );
  expiryTimer.unref();
}
if (initialSnapshot) scheduleSnapshotExpiry(initialSnapshot);

const recentTrackCache = createSpotifyCache({
  ttlMs: SPOTIFY_CACHE_TTL_MS,
  rateLimit: rateLimitState("spotify.retry"),
  initialLastKnown: initialSnapshot,
  onSuccessfulTrack: (snapshot) => {
    saveSpotifySnapshot(snapshotFile, snapshot);
    scheduleSnapshotExpiry(snapshot);
  },
  load: async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await loadRecentTrack();
      } catch (error) {
        if (!(error instanceof SpotifyRequestError) || error.status !== 401)
          throw error;
        token = null;
        if (
          attempt ||
          error.operation === "token refresh" ||
          error.retryAfterMs
        )
          throw error;
      }
    }
  },
});

export function getSpotifyRecentTrack(): Promise<SpotifyCacheResult> {
  return recentTrackCache.get();
}
