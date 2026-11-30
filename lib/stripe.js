// lib/stripe.js
// One lazily-created Stripe client for the whole server. Returns null when
// STRIPE_SECRET_KEY is not configured so callers can answer with a clear
// "Stripe is not configured" error instead of crashing at import time.
import Stripe from "stripe";

let client;
let testOverride;

export function getStripe() {
  if (testOverride !== undefined) return testOverride;
  if (client === undefined) {
    const key = process.env.STRIPE_SECRET_KEY;
    client = key ? new Stripe(key) : null;
  }
  return client;
}

/** Test-only seam: pass a fake client, or undefined to restore the real one. */
export function __setStripeClientForTests(fake) {
  testOverride = fake;
}

export function stripeNotConfiguredResponseBody() {
  return { message: "Payments are not configured on this server." };
}
