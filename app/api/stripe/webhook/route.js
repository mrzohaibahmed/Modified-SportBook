import { NextResponse } from "next/server";
import Stripe from "stripe";
import { finalizeCheckoutSession } from "@/lib/booking/finalize-checkout";
import { releaseExpiredCheckout } from "@/lib/booking/checkout-orders";
import { reportError, reportWarning } from "@/lib/monitoring";
import { syncRefundFromStripe } from "@/lib/booking/refund-sync";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

// POST /api/stripe/webhook
//
// Authoritative source of truth for booking confirmation. Stripe calls this
// server-to-server as soon as a Checkout Session's payment succeeds, so a
// Booking still gets created even if the player's browser closes, loses
// connectivity, or never completes the /api/stripe/confirm round-trip after
// redirect -- the exact gap the fast-path-only design used to have.
//
// Idempotent by construction: finalizeCheckoutSession() is the same
// function app/api/stripe/confirm/route.js calls, so a redelivered event
// (Stripe retries on any non-2xx response) or a race with the client's own
// confirm call both resolve to the same single Booking via the
// paymentIntentId unique index.
export async function POST(request) {
  if (!stripe) {
    console.error("Stripe webhook received but STRIPE_SECRET_KEY is not configured.");
    return NextResponse.json({ message: "Stripe is not configured" }, { status: 500 });
  }
  if (!webhookSecret) {
    console.error("Stripe webhook received but STRIPE_WEBHOOK_SECRET is not configured.");
    return NextResponse.json({ message: "Webhook secret is not configured" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ message: "Missing stripe-signature header" }, { status: 400 });
  }

  // Signature verification requires the exact raw request bytes -- read as
  // text before any JSON parsing.
  const rawBody = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("❌ Stripe webhook signature verification failed:", err.message);
    return NextResponse.json({ message: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.expired") {
    // The player never paid: release the slots that were held for this
    // session so other players can book them.
    try {
      const { released } = await releaseExpiredCheckout(event.data.object);
      return NextResponse.json({ received: true, released }, { status: 200 });
    } catch (error) {
      reportError(error, { message: "Error releasing expired checkout" });
      return NextResponse.json({ message: "Webhook processing failed" }, { status: 500 });
    }
  }

  if (event.type === "charge.refunded") {
    // Refunds made outside the app (e.g. from the Stripe dashboard).
    try {
      const result = await syncRefundFromStripe(event.data.object);
      return NextResponse.json({ received: true, ...result }, { status: 200 });
    } catch (error) {
      reportError(error, { message: "Error syncing Stripe refund" });
      return NextResponse.json({ message: "Webhook processing failed" }, { status: 500 });
    }
  }

  if (event.type !== "checkout.session.completed") {
    // Not an event this app needs to act on -- acknowledge so Stripe stops retrying it.
    return NextResponse.json({ received: true, ignored: event.type }, { status: 200 });
  }

  try {
    const session = event.data.object;
    const result = await finalizeCheckoutSession(session);

    if (!result.ok) {
      // A business-rule rejection (e.g. a slot conflict) is not something
      // retrying will fix -- acknowledge so Stripe doesn't keep redelivering.
      // Paid sessions that can't become a booking have already been
      // refunded by finalizeCheckoutSession (a failed refund throws and
      // lands in the 500 branch below, so Stripe retries it).
      reportWarning("Paid checkout session did not become a booking", {
        sessionId: session.id,
        code: result.code,
        refunded: !!result.refunded,
      });
      return NextResponse.json({ received: true, code: result.code }, { status: 200 });
    }

    return NextResponse.json({ received: true, bookingId: result.booking._id }, { status: 200 });
  } catch (error) {
    // A transient failure (e.g. MongoDB temporarily unreachable) -- return a
    // non-2xx so Stripe retries delivery automatically over the next ~3 days.
    reportError(error, { message: "Error processing Stripe webhook (Stripe will retry)" });
    return NextResponse.json({ message: "Webhook processing failed" }, { status: 500 });
  }
}
