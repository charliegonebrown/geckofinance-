/** Small in-memory TTL cache and request spacer. Works in API routes and in Node scripts. */

type Entry = { value: unknown; expires: number };
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = fn()
    .then((v) => {
      store.set(key, { value: v, expires: Date.now() + ttlMs });
      if (store.size > 2000) {
        const first = store.keys().next().value;
        if (first !== undefined) store.delete(first);
      }
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * Returns a function that spaces calls at least `minIntervalMs` apart
 * (e.g. 100 ms = max 10 requests/second, the SEC limit).
 */
export function makeSpacer(minIntervalMs: number) {
  let next = 0;
  return async function wait() {
    const now = Date.now();
    const at = Math.max(now, next);
    next = at + minIntervalMs;
    if (at > now) await new Promise((r) => setTimeout(r, at - now));
  };
}

/** Run async work over items with a fixed concurrency. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
