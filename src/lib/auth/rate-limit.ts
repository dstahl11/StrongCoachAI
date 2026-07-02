import "server-only";

/**
 * Small in-memory sliding-window rate limiter (per key). Suits a single
 * self-hosted container; swap for Redis if the app is ever scaled out.
 */
const buckets = new Map<string, number[]>();

/** Record an attempt for `key`; returns false when over `max` in `windowMs`. */
export function allowAttempt(key: string, max = 10, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  // opportunistic cleanup to keep the map bounded
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return true;
}

/** Clear attempts for a key (e.g. after a successful login). */
export function clearAttempts(key: string) {
  buckets.delete(key);
}
