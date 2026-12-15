/**
 * Small in-memory fixed-window limiter for failed login attempts.
 *
 * State lives in this process only: it resets on restart and is not shared
 * between replicas. That is enough for a single-container blog backend.
 */
type Bucket = { count: number; resetAt: number };

export type AttemptLimiter = {
  /** Seconds until the key may try again, or 0 when it is not blocked. */
  retryAfter(key: string): number;
  /** Records one failed attempt for the key. */
  fail(key: string): void;
  /** Forgets the key, e.g. after a successful login. */
  reset(key: string): void;
};

export function createAttemptLimiter(options: {
  max: number;
  windowMs: number;
  now?: () => number;
}): AttemptLimiter {
  const { max, windowMs } = options;
  const now = options.now ?? Date.now;
  const buckets = new Map<string, Bucket>();

  const live = (key: string) => {
    const bucket = buckets.get(key);
    if (bucket && bucket.resetAt <= now()) {
      buckets.delete(key);
      return undefined;
    }
    return bucket;
  };

  // Drop expired buckets now and then so the map cannot grow without bound.
  const sweep = setInterval(() => {
    const t = now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= t) buckets.delete(key);
    }
  }, windowMs);
  sweep.unref?.();

  return {
    retryAfter(key) {
      const bucket = live(key);
      if (!bucket || bucket.count < max) return 0;
      return Math.max(1, Math.ceil((bucket.resetAt - now()) / 1000));
    },
    fail(key) {
      const bucket = live(key);
      if (bucket) {
        bucket.count += 1;
      } else {
        buckets.set(key, { count: 1, resetAt: now() + windowMs });
      }
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}
