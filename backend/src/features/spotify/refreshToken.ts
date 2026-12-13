import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";
import { readState, writeState } from "../../utils/activityState";
import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_REFRESH_TOKEN,
  SPOTIFY_SETUP,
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

// Only an explicitly opted-in local .env may be changed by the setup callback.
export function saveLocalAuthorization(value: string) {
  const file = ".env";
  if (SPOTIFY_SETUP !== "save") throw new Error("Local setup is disabled");
  const source = readFileSync(file, "utf8");
  const env = parse(source);
  if (
    env.SPOTIFY_LOCAL_SETUP !== "save" ||
    env.SPOTIFY_CLIENT_ID !== SPOTIFY_CLIENT_ID ||
    env.SPOTIFY_REFRESH_TOKEN !== SPOTIFY_REFRESH_TOKEN ||
    !/^[a-zA-Z0-9._~+/=-]{1,8192}$/.test(value)
  )
    throw new Error("Local Spotify setup configuration changed");

  const updated = source
    .replace(/^SPOTIFY_LOCAL_SETUP=save(?:\r?\n|$)/m, "")
    .replace(
      /^SPOTIFY_REFRESH_TOKEN=[^\r\n]*/m,
      () => "SPOTIFY_REFRESH_TOKEN=" + value,
    );
  const result = parse(updated);
  if (result.SPOTIFY_LOCAL_SETUP || result.SPOTIFY_REFRESH_TOKEN !== value)
    throw new Error("Invalid local Spotify setup file");
  const temp = file + "." + randomBytes(12).toString("hex");
  writeFileSync(temp, updated, { mode: 0o600, flag: "wx" });
  try {
    renameSync(temp, file);
  } catch (error) {
    unlinkSync(temp);
    throw error;
  }
  refreshToken = value;
}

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
