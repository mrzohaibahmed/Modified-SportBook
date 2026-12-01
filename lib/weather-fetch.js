// lib/weather-fetch.js
//
// Small cached fetcher for the OpenWeatherMap calls used by dynamic pricing
// and the slot recommender. Weather is an optional input to both (they
// already fall back when it's missing), so a slow or unreachable weather
// service must never hold a page up:
//
//   - every request has a hard timeout (default 2.5s) instead of waiting for
//     the OS-level TCP timeout (~21s on Windows);
//   - a successful response is cached (default 10 min), as before;
//   - a failure is cached briefly (default 60s), so a blocked/down service
//     costs one timeout per minute instead of one per request;
//   - concurrent requests for the same URL share one in-flight call.

export const WEATHER_TIMEOUT_MS = 2500
export const WEATHER_SUCCESS_TTL_MS = 10 * 60 * 1000
export const WEATHER_FAILURE_TTL_MS = 60 * 1000

/**
 * @param {object} [opts]
 * @param {number} [opts.timeoutMs]
 * @param {number} [opts.successTtlMs]
 * @param {number} [opts.failureTtlMs]
 * @param {typeof fetch} [opts.fetchImpl]  injectable for tests
 * @param {() => number} [opts.now]        injectable for tests
 * @param {string} [opts.label]            used in log messages
 */
export function createWeatherFetcher({
  timeoutMs = WEATHER_TIMEOUT_MS,
  successTtlMs = WEATHER_SUCCESS_TTL_MS,
  failureTtlMs = WEATHER_FAILURE_TTL_MS,
  fetchImpl,
  now = () => Date.now(),
  label = "Weather",
} = {}) {
  const cache = new Map() // url -> { data, expiresAt }
  const inFlight = new Map() // url -> Promise

  async function load(url) {
    const doFetch = fetchImpl || globalThis.fetch
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await doFetch(url, { signal: controller.signal, cache: "no-store" })
      if (!res.ok) {
        console.warn(`${label} API error: HTTP ${res.status}`)
        return null
      }
      return await res.json()
    } catch (e) {
      console.warn(`${label} fetch failed${controller.signal.aborted ? ` (timed out after ${timeoutMs}ms)` : ""}:`, e?.message || e)
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  /** Resolves to the parsed JSON, or null when unavailable. Never throws. */
  async function get(url) {
    const hit = cache.get(url)
    if (hit && now() < hit.expiresAt) return hit.data

    if (inFlight.has(url)) return inFlight.get(url)

    const p = load(url).then((data) => {
      cache.set(url, { data, expiresAt: now() + (data ? successTtlMs : failureTtlMs) })
      inFlight.delete(url)
      return data
    })
    inFlight.set(url, p)
    return p
  }

  return { get, clear: () => (cache.clear(), inFlight.clear()) }
}
