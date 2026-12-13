import "dotenv/config";

function assertEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function parsePort(value: string | undefined): number {
  if (!value) {
    return 4000;
  }

  const port = Number(value);

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error("PORT must be between 1 and 65535");
  }

  return port;
}

function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (!value) {
    return fallback;
  }

  const parsedValue = Number(value);

  if (
    !Number.isSafeInteger(parsedValue) ||
    parsedValue <= 0 ||
    parsedValue > 86_400_000
  ) {
    throw new Error(`${name} must be between 1 and 86400000 ms`);
  }

  return parsedValue;
}

export const PORT = parsePort(process.env.PORT);
export const GITHUB_CACHE_TTL_MS = parsePositiveInteger(
  process.env.GITHUB_CACHE_TTL_MS,
  60_000,
  "GITHUB_CACHE_TTL_MS",
);
export const SPOTIFY_CACHE_TTL_MS = parsePositiveInteger(
  process.env.SPOTIFY_CACHE_TTL_MS,
  120_000,
  "SPOTIFY_CACHE_TTL_MS",
);
export const GITHUB_ACCESS_TOKEN = assertEnv("GITHUB_ACCESS_TOKEN");
export const SPOTIFY_CLIENT_ID = assertEnv("SPOTIFY_CLIENT_ID");
export const SPOTIFY_CLIENT_SECRET = assertEnv("SPOTIFY_CLIENT_SECRET");
export const SPOTIFY_REDIRECT_URI =
  process.env.SPOTIFY_REDIRECT_URI?.trim() ||
  `http://127.0.0.1:${PORT}/api/spotify/callback`;
const setup = process.env.SPOTIFY_LOCAL_SETUP;
export const SPOTIFY_SETUP =
  process.env.NODE_ENV !== "production" &&
  (setup === "true" || setup === "save") &&
  setup;
export const SPOTIFY_REFRESH_TOKEN = SPOTIFY_SETUP
  ? process.env.SPOTIFY_REFRESH_TOKEN?.trim()
  : assertEnv("SPOTIFY_REFRESH_TOKEN");
