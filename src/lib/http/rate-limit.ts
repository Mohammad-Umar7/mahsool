/**
 * A small in-memory limiter: enough to stop a stuck form or a bored script
 * from flooding a farm with requests. Each server instance keeps its own count.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** True when this caller may go ahead. */
export function allow(scope: string, key: string, limit = 12, windowMs = 60_000, now = Date.now()): boolean {
  const id = `${scope}:${key}`;
  const bucket = buckets.get(id);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [name, value] of buckets) if (value.resetAt <= now) buckets.delete(name);
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function resetRateLimits(): void {
  buckets.clear();
}
