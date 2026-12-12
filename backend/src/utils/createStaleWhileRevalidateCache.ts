type Options<T> = {
  ttlMs: number;
  rateLimit?: { until: number; save: (retryAt: number) => void };
  staleMs: number;
  load: () => Promise<T>;
  now?: () => number;
};

export class RefreshError extends Error {
  constructor(public readonly retryAfterMs = 0) {
    super("Upstream refresh failed");
  }
}

export function createStaleWhileRevalidateCache<T>({
  ttlMs,
  rateLimit,
  staleMs,
  load,
  now = () => Date.now(),
}: Options<T>) {
  let entry: { value: T; expiresAt: number } | undefined;
  let inFlight: Promise<T> | undefined;
  let retryAt = rateLimit?.until ?? 0;
  let failures = 0;

  function refresh() {
    inFlight = Promise.resolve()
      .then(load)
      .then((value) => {
        entry = { value, expiresAt: now() + ttlMs };
        failures = 0;
        retryAt = 0;
        return value;
      })
      .catch((error: unknown) => {
        const backoff = Math.min(
          300_000,
          30_000 * 2 ** Math.min(failures++, 4),
        );
        const retryAfter =
          error instanceof RefreshError ? error.retryAfterMs : 0;
        retryAt = now() + Math.max(backoff, retryAfter);
        if (retryAfter > 0) rateLimit?.save(retryAt);
        console.warn("GitHub refresh failed, retry after", retryAt);
        throw new RefreshError();
      })
      .finally(() => {
        inFlight = undefined;
      });
    return inFlight;
  }

  async function get() {
    const time = now();
    if (entry && time < entry.expiresAt)
      return { value: entry.value, stale: false };
    if (entry && time < entry.expiresAt + staleMs) {
      if (!inFlight && time >= retryAt)
        void refresh().catch(() => {
          // The shared refresh already recorded the failure and cooldown.
        });
      return { value: entry.value, stale: true };
    }
    entry = undefined;
    if (time < retryAt) throw new RefreshError(retryAt - time);
    return { value: await (inFlight ?? refresh()), stale: false };
  }

  return { get };
}
