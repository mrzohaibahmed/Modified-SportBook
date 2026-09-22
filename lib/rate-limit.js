// lib/rate-limit.js
//
// A simple in-memory, fixed-window rate limiter for the handful of routes
// most exposed to abuse: unauthenticated POST endpoints (contact, chatbot)
// and account creation.
//
// Deliberately lightweight rather than a distributed solution: state lives
// in this process's memory, so it protects a single server instance but
// does NOT share counters across multiple concurrent serverless
// instances/regions. That's an acceptable starting point for this app's
// current scale, but if it's ever deployed across multiple concurrent
// instances, replace the Map below with a shared store (e.g. Upstash
// Redis) before relying on this for real abuse protection.
const buckets = new Map();

function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function cleanupStaleBuckets(now, windowMs) {
  // Opportunistic cleanup so the Map doesn't grow unbounded in a
  // long-lived process; only runs once the table gets reasonably large.
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (now - bucket.windowStart >= windowMs) buckets.delete(key);
  }
}

/**
 * Allows at most `limit` requests per `windowMs` milliseconds for the
 * combination of `routeKey` and the caller's IP.
 * @returns {{allowed: boolean, retryAfterSeconds: number}}
 */
export function checkRateLimit(request, routeKey, { limit, windowMs }) {
  const now = Date.now();
  cleanupStaleBuckets(now, windowMs);

  const key = `${routeKey}:${getClientIp(request)}`;
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    bucket = { windowStart: now, count: 0 };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  const allowed = bucket.count <= limit;
  const retryAfterSeconds = Math.ceil((bucket.windowStart + windowMs - now) / 1000);
  return { allowed, retryAfterSeconds: Math.max(1, retryAfterSeconds) };
}

export function rateLimitResponse(retryAfterSeconds) {
  return new Response(
    JSON.stringify({ message: "Too many requests. Please try again shortly." }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
