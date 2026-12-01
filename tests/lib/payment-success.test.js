// Payment success page helpers: the page must not call /api/stripe/confirm
// until Firebase has restored the session (and a token exists) after the
// Stripe redirect. The confirm loop itself keeps its old behaviour.
import { describe, it, expect, vi, afterEach } from "vitest"
import {
  MISSING_SESSION_MESSAGE,
  TOKEN_UNAVAILABLE_MESSAGE,
  confirmCheckoutSession,
  getConfirmGate,
} from "@/lib/payment-success"

// Tests share one module registry (isolate: false), so undo console spies.
afterEach(() => {
  vi.restoreAllMocks()
})

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})

describe("getConfirmGate", () => {
  it("needs a session id first", () => {
    expect(getConfirmGate({ sessionId: null, authLoading: false, user: { uid: "u1" } })).toBe("missing-session")
  })

  it("waits while auth is still loading, even with no user yet", () => {
    expect(getConfirmGate({ sessionId: "cs_1", authLoading: true, user: null })).toBe("waiting-auth")
    expect(getConfirmGate({ sessionId: "cs_1", authLoading: true, user: { uid: "u1" } })).toBe("waiting-auth")
  })

  it("reports signed-out only after auth has finished loading", () => {
    expect(getConfirmGate({ sessionId: "cs_1", authLoading: false, user: null })).toBe("signed-out")
  })

  it("is ready once loading is done and a user is signed in", () => {
    expect(getConfirmGate({ sessionId: "cs_1", authLoading: false, user: { uid: "u1" } })).toBe("ready")
  })
})

describe("confirmCheckoutSession", () => {
  const noSleep = vi.fn(async () => {})

  it("does not call the confirm endpoint until a token is available", async () => {
    const request = vi.fn()
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => null, request, sleep: noSleep })
    expect(request).not.toHaveBeenCalled()
    expect(result).toEqual({ error: TOKEN_UNAVAILABLE_MESSAGE, reason: "no-token" })
  })

  it("does not call anything without a session id", async () => {
    const getToken = vi.fn(async () => "tok")
    const request = vi.fn()
    const result = await confirmCheckoutSession({ sessionId: "", getToken, request })
    expect(getToken).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
    expect(result.error).toBe(MISSING_SESSION_MESSAGE)
  })

  it("posts the session id once a token exists and returns the booking", async () => {
    const booking = { _id: "b1", slots: [] }
    const request = vi.fn(async () => jsonResponse(200, { booking }))
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => "tok", request, sleep: noSleep })
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith("/api/stripe/confirm", {
      method: "POST",
      body: JSON.stringify({ sessionId: "cs_1" }),
      cache: "no-store",
    })
    expect(result).toEqual({ booking })
  })

  it("retries on server errors with the same backoff, then succeeds", async () => {
    const sleep = vi.fn(async () => {})
    const request = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(500, {}))
      .mockResolvedValueOnce(jsonResponse(200, {})) // ok but booking not ready yet
      .mockResolvedValueOnce(jsonResponse(200, { booking: { _id: "b1" } }))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => "tok", request, sleep })
    expect(request).toHaveBeenCalledTimes(3)
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1500, 3000])
    expect(result).toEqual({ booking: { _id: "b1" } })
  })

  it("stops at a 4xx and shows the server's message", async () => {
    const request = vi.fn(async () => jsonResponse(409, { message: "That slot was taken; you've been refunded." }))
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => "tok", request, sleep: noSleep })
    expect(request).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ error: "That slot was taken; you've been refunded.", reason: "rejected" })
  })

  it("gives up after the maximum attempts", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const request = vi.fn(async () => jsonResponse(503, {}))
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => "tok", request, sleep: noSleep, maxAttempts: 3 })
    expect(request).toHaveBeenCalledTimes(3)
    expect(result.reason).toBe("gave-up")
  })

  it("turns a thrown error into the unexpected-error message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const request = vi.fn(async () => {
      throw new Error("You must be signed in to do that.")
    })
    const result = await confirmCheckoutSession({ sessionId: "cs_1", getToken: async () => "tok", request, sleep: noSleep })
    expect(result.reason).toBe("unexpected")
  })

  it("stops quietly when the page goes away", async () => {
    let cancelled = false
    const request = vi.fn(async () => {
      cancelled = true
      return jsonResponse(500, {})
    })
    const result = await confirmCheckoutSession({
      sessionId: "cs_1",
      getToken: async () => "tok",
      request,
      sleep: noSleep,
      isCancelled: () => cancelled,
    })
    expect(request).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ cancelled: true })
  })
})
