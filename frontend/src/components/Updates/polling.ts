// The backend owns both upstream caches.
const POLL_INTERVAL_MS = 30_000;
const RETRY_INTERVAL_MS = 10_000;

type PollingOptions<T> = {
  load: (signal: AbortSignal) => Promise<T>;
  onSuccess: (value: T, awaitingRefresh: boolean) => void;
  onError: () => void;
  onHidden?: () => void;
  intervalMs?: number;
  followUpMs?: number;
  isStale?: (value: T) => boolean;
};

export function startPolling<T>({
  load,
  onSuccess,
  onError,
  onHidden,
  intervalMs = POLL_INTERVAL_MS,
  followUpMs = 5000,
  isStale,
}: PollingOptions<T>): () => void {
  let disposed = false;
  let retriedStale = false;
  let timeoutId: number | undefined;
  let currentController: AbortController | null = null;

  function schedule(delay: number) {
    window.clearTimeout(timeoutId);
    if (!disposed && !document.hidden) {
      timeoutId = window.setTimeout(() => void refresh(), delay);
    }
  }

  async function refresh() {
    if (disposed || document.hidden || currentController) return;

    const controller = new AbortController();
    currentController = controller;
    let nextDelay = intervalMs;
    try {
      const value = await load(controller.signal);
      if (disposed || controller.signal.aborted) return;
      // Pick up a completed background refresh once without hammering a failing upstream.
      const stale = isStale?.(value) ?? false;
      const awaitingRefresh = stale && !retriedStale;
      if (awaitingRefresh) nextDelay = followUpMs;
      retriedStale = stale;
      onSuccess(value, awaitingRefresh);
    } catch {
      if (disposed || controller.signal.aborted) return;
      nextDelay = RETRY_INTERVAL_MS;
      onError();
    } finally {
      if (currentController === controller) currentController = null;
      if (!disposed) schedule(controller.signal.aborted ? 0 : nextDelay);
    }
  }

  function handleVisibilityChange() {
    window.clearTimeout(timeoutId);
    if (document.hidden) {
      currentController?.abort();
      onHidden?.();
    } else if (currentController) {
      schedule(1_000);
    } else {
      void refresh();
    }
  }

  document.addEventListener("visibilitychange", handleVisibilityChange);
  if (!document.hidden) void refresh();
  return () => {
    disposed = true;
    window.clearTimeout(timeoutId);
    currentController?.abort();
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}
