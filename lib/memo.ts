// A value kept in this server instance's memory for a short time, so busy pages
// (and crawlers) do not read the same rows from Supabase on every view. Memory, not Vercel's shared cache: on the free
// plan that cache is metered in 8 KB units (1 million a month for the whole team) and is switched off for the rest of
// the month when they run out, while a whole catalogue is hundreds of kilobytes.
//
// Requests that arrive while a read is running share it. When a refresh fails, the last good value is served for up
// to `staleMs` longer (then the error shows), so a short Supabase outage does not empty the marketplace.

export type MemoOptions = {
  /** How long a value is used before it is read again. */
  ttlMs: number;
  /** After a failed refresh, how much longer the last good value may still be served. */
  staleMs?: number;
  /** Clock, for tests. */
  now?: () => number;
};

export function instanceMemo<T>(load: () => Promise<T>, options: MemoOptions): () => Promise<T> {
  const now = options.now ?? Date.now;
  let entry: { value: T; at: number } | null = null;
  let pending: Promise<T> | null = null;
  return async () => {
    const started = now();
    if (entry && started - entry.at < options.ttlMs) return entry.value;
    if (!pending) {
      pending = load()
        .then((value) => {
          entry = { value, at: now() };
          return value;
        })
        .finally(() => {
          pending = null;
        });
    }
    try {
      return await pending;
    } catch (error) {
      if (entry && started - entry.at < options.ttlMs + (options.staleMs ?? 0)) return entry.value;
      throw error;
    }
  };
}
