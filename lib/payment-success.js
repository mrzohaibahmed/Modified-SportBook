// lib/payment-success.js
//
// Client-side helpers for /payment/success. After Stripe redirects back the
// page is a fresh load, so Firebase is still restoring the session for a
// moment. Calling the confirm endpoint during that window used to fail with
// "You must be signed in" and show an error until "Try again" was pressed.
//
// Kept free of browser/Firebase imports so it can be unit-tested; the page
// passes in getAuthToken / authFetch.

export const MISSING_SESSION_MESSAGE = "Missing payment session. Please try your booking again."
export const TOKEN_UNAVAILABLE_MESSAGE =
  "We couldn't verify your sign-in to finish this booking. Please try again."
const GAVE_UP_MESSAGE =
  "We received your payment but could not finalize the booking automatically yet. Please try again in a moment."
const UNEXPECTED_MESSAGE = "An unexpected error occurred while finalizing your booking."
const DEFINITE_FAILURE_MESSAGE =
  "We couldn't complete this booking. Please check your dashboard or contact support."

/**
 * Whether the page may call the confirm endpoint yet.
 * @returns {"missing-session" | "waiting-auth" | "signed-out" | "ready"}
 */
export function getConfirmGate({ sessionId, authLoading, user }) {
  if (!sessionId) return "missing-session"
  if (authLoading) return "waiting-auth"
  if (!user?.uid) return "signed-out"
  return "ready"
}

/**
 * Confirms a Stripe Checkout session once a Firebase ID token is available.
 * Same request, retry count, backoff and messages as before; the only
 * change is that nothing is sent until getToken() returns a token.
 *
 * @param {object} opts
 * @param {string} opts.sessionId
 * @param {() => Promise<string|null>} opts.getToken
 * @param {(url: string, init: object) => Promise<Response>} opts.request  authFetch in the app
 * @param {(ms: number) => Promise<void>} [opts.sleep]
 * @param {() => boolean} [opts.isCancelled]  stop early (e.g. page unmounted)
 * @param {number} [opts.maxAttempts]
 * @returns {Promise<{ booking: object } | { error: string, reason: string } | { cancelled: true }>}
 */
export async function confirmCheckoutSession({
  sessionId,
  getToken,
  request,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  isCancelled = () => false,
  maxAttempts = 5,
}) {
  if (!sessionId) return { error: MISSING_SESSION_MESSAGE, reason: "missing-session" }

  try {
    const token = await getToken()
    if (isCancelled()) return { cancelled: true }
    if (!token) return { error: TOKEN_UNAVAILABLE_MESSAGE, reason: "no-token" }

    // Retry a few times to handle eventual consistency (Stripe webhook lag, DB latency, etc.)
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const res = await request("/api/stripe/confirm", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
        cache: "no-store",
      })
      if (isCancelled()) return { cancelled: true }

      if (res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data.booking) return { booking: data.booking }
      } else {
        const data = await res.json().catch(() => ({}))
        // 4xx = a definite answer (e.g. the slot was taken and the
        // payment was refunded) -- retrying won't change it.
        if (res.status >= 400 && res.status < 500) {
          return { error: data.message || DEFINITE_FAILURE_MESSAGE, reason: "rejected" }
        }
        console.error(`Failed to confirm payment (attempt ${attempt})`, data)
      }

      // Backoff before retrying
      if (attempt < maxAttempts) {
        await sleep(Math.min(1500 * attempt, 5000))
        if (isCancelled()) return { cancelled: true }
      }
    }

    return { error: GAVE_UP_MESSAGE, reason: "gave-up" }
  } catch (error) {
    console.error("Error confirming payment:", error)
    return { error: UNEXPECTED_MESSAGE, reason: "unexpected" }
  }
}
