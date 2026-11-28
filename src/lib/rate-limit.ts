/**
 * Small fixed-window limiter for the auth routes.
 *
 * It lives in the isolate's memory: on Cloudflare (or any multi-instance
 * deploy) each instance counts separately, so this raises the cost of a
 * password-spray but is not a distributed guarantee. That is still better than
 * the alternative — bcrypt alone was the only thing slowing guesses down.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5_000;

function prune(now: number) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // still full: drop the oldest insertions (Map keeps insertion order)
  while (buckets.size >= MAX_KEYS) {
    const oldest = buckets.keys().next();
    if (oldest.done) break;
    buckets.delete(oldest.value);
  }
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: true; remaining: number } | { ok: false; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    prune(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, remaining: limit - bucket.count };
}

/** Best-effort client identity for keying a bucket. */
export function clientKey(request: Request, scope: string, extra?: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  return `${scope}:${ip}${extra ? `:${extra.toLowerCase()}` : ""}`;
}

/** Test seam: forget every bucket. */
export function resetRateLimits() {
  buckets.clear();
}
