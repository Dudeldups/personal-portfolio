import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { readState, writeState } from "../../utils/activityState";
import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_REFRESH_TOKEN,
} from "../../utils/assertEnv";

// Bind a replacement to the configured authorization. A new seed takes precedence.
// The seed is a high-entropy secret, supplied separately from the volume.
function key() {
  return createHash("sha256")
    .update(SPOTIFY_CLIENT_ID + ":" + SPOTIFY_REFRESH_TOKEN)
    .digest();
}

function load() {
  if (!SPOTIFY_REFRESH_TOKEN) return;
  const data = readState("spotify.auth");
  if (data) {
    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key(),
        data.subarray(0, 12),
      );
      decipher.setAuthTag(data.subarray(12, 28));
      return (
        Buffer.concat([
          decipher.update(data.subarray(28)),
          decipher.final(),
        ]).toString() || undefined
      );
    } catch {
      console.warn(
        "Spotify authorization changed or unreadable, using configured credentials",
      );
    }
  }
  return SPOTIFY_REFRESH_TOKEN;
}

export let refreshToken = load();

export function replaceRefreshToken(value: string | undefined) {
  if (value === refreshToken) return;
  refreshToken = value;
  if (!process.env.ACTIVITY_STATE_DIR?.trim()) {
    console.warn("Spotify authorization changed without persistent storage");
    return;
  }
  // An authenticated empty record prevents retrying a revoked grant on restart.
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const content = Buffer.concat([cipher.update(value ?? ""), cipher.final()]);
  writeState("spotify.auth", Buffer.concat([iv, cipher.getAuthTag(), content]));
}
