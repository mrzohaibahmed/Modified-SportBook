// lib/weather-fetch.js: a slow or unreachable weather service must not hold
// pricing/recommendation requests up.
import { describe, it, expect, vi, afterEach } from "vitest"
import { createWeatherFetcher } from "@/lib/weather-fetch"

// Tests share one module registry (isolate: false), so undo console spies.
afterEach(() => {
  vi.restoreAllMocks()
})

const ok = (body) => ({ ok: true, status: 200, json: async () => body })

/** A fetch that never answers unless aborted (like a blocked host). */
const hangingFetch = () =>
  vi.fn(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")))
      })
  )

describe("createWeatherFetcher", () => {
  it("gives up after the timeout instead of hanging", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const fetchImpl = hangingFetch()
    const weather = createWeatherFetcher({ fetchImpl, timeoutMs: 50 })

    const started = Date.now()
    await expect(weather.get("https://w/1")).resolves.toBeNull()
    expect(Date.now() - started).toBeLessThan(1000)
    expect(fetchImpl.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })

  it("remembers a failure briefly, then retries", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    let t = 1_000
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down")
    })
    const weather = createWeatherFetcher({ fetchImpl, failureTtlMs: 60_000, now: () => t })

    expect(await weather.get("https://w/2")).toBeNull()
    t += 30_000
    expect(await weather.get("https://w/2")).toBeNull()
    expect(fetchImpl).toHaveBeenCalledTimes(1) // second call served from the failure cache

    t += 31_000 // past the 60s failure window
    expect(await weather.get("https://w/2")).toBeNull()
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it("caches a successful response for the success window", async () => {
    let t = 0
    const fetchImpl = vi.fn(async () => ok({ main: { temp: 31 } }))
    const weather = createWeatherFetcher({ fetchImpl, successTtlMs: 600_000, now: () => t })

    expect(await weather.get("https://w/3")).toEqual({ main: { temp: 31 } })
    t += 599_000
    expect(await weather.get("https://w/3")).toEqual({ main: { temp: 31 } })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    t += 2_000
    await weather.get("https://w/3")
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it("treats a non-OK HTTP response as unavailable", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }))
    const weather = createWeatherFetcher({ fetchImpl })
    expect(await weather.get("https://w/4")).toBeNull()
  })

  it("shares one in-flight request between concurrent callers", async () => {
    let release
    const fetchImpl = vi.fn(
      () =>
        new Promise((resolve) => {
          release = () => resolve(ok({ id: 1 }))
        })
    )
    const weather = createWeatherFetcher({ fetchImpl })

    const a = weather.get("https://w/5")
    const b = weather.get("https://w/5")
    release()
    expect(await a).toEqual({ id: 1 })
    expect(await b).toEqual({ id: 1 })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
