export async function fetchJson<T>(
  input: string,
  init?: RequestInit,
): Promise<T> {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}
