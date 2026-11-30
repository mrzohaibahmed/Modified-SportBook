// lib/rate-limit.js
//
// Fixed-window rate limiter.
//
// - With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set, counters
//   live in Upstash Redis, so the limit holds across every serverless
//   instance (an in-memory counter only covers one instance, which on
//   Vercel means almost nothing).
// - Without them (local dev, tests) it falls back to in-memory counters.
// - If Upstash is slow or unreachable, requests are ALLOWED (fail open) and
//   a warning is logged: a limiter outage must not take the site down.

const UPSTASH_TIMEOUT_MS = 1500;
const memoryBuckets = new Map();

function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function upstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

function checkInMemory(key, limit, windowMs) {
  const now = Date.now();
  // Opportunistic cleanup so the Map doesn't grow unbounded.
  if (memoryBuckets.size >= 5000) {
    for (const [k, bucket] of memoryBuckets) {
      if (now - bucket.windowStart >= bucket.windowMs) memoryBuckets.delete(k);
    }
  }
  let bucket = memoryBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    bucket = { windowStart: now, windowMs, count: 0 };
    memoryBuckets.set(key, bucket);
  }
  bucket.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.windowStart + windowMs - now) / 1000));
  return { allowed: bucket.count <= limit, retryAfterSeconds };
}

async function checkWithUpstash({ url, token }, key, limit, windowMs) {
  // One round trip: start the window if it doesn't exist, count this
  // request, and read how long the window has left.
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["SET", key, "0", "PX", String(windowMs), "NX"],
      ["INCR", key],
      ["PTTL", key],
    ]),
    cache: "no-store",
    signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Upstash responded ${res.status}`);
  const [, incr, pttl] = await res.json();
  if (incr?.error) throw new Error(incr.error);
  const count = Number(incr?.result);
  const ttlMs = Number(pttl?.result);
  return {
    allowed: count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((ttlMs > 0 ? ttlMs : windowMs) / 1000)),
  };
}

/**
 * Allows at most `limit` requests per `windowMs` for `routeKey` and the
 * caller -- `identifier` (e.g. the verified uid) when given, otherwise the
 * client IP.
 * @returns {Promise<{allowed: boolean, retryAfterSeconds: number}>}
 */
export async function checkRateLimit(request, routeKey, { limit, windowMs, identifier }) {
  const key = `rl:${routeKey}:${identifier || getClientIp(request)}`;
  const upstash = upstashConfig();
  if (upstash) {
    try {
      return await checkWithUpstash(upstash, key, limit, windowMs);
    } catch (error) {
      console.warn(`⚠️ Rate limiter unavailable, allowing request (${routeKey}):`, error?.message || error);
      return { allowed: true, retryAfterSeconds: 0 };
    }
  }
  return checkInMemory(key, limit, windowMs);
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

/** Test-only: clear in-memory counters between tests. */
export function __resetRateLimitsForTests() {
  memoryBuckets.clear();
}
