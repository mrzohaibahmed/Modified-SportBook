import { NextResponse } from "next/server";
import { finalizeCheckoutSession } from "@/lib/booking/finalize-checkout";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const STATUS_BY_CODE = {
  not_paid: 400,
  invalid_metadata: 400,
  ground_not_found: 409,
  paid_slots_not_reserved: 409,
  slot_conflict: 409,
  refunded: 409,
};

// POST /api/stripe/confirm
// Body: { sessionId: string }
//
// Fast path: the browser calls this right after Stripe redirects back, so
// the player sees confirmation immediately instead of waiting for webhook
// delivery. The webhook (app/api/stripe/webhook/route.js) is the
// authoritative fallback that finalizes the same booking even if this
// call never happens -- both share the same idempotent logic in
// lib/booking/finalize-checkout.js, so calling this before or after (or
// never) the webhook fires always converges on exactly one booking (or
// exactly one refund).
export async function POST(request) {
  try {
    // Each call hits the Stripe API; keep a scripted client from burning
    // through our Stripe rate limit.
    const limited = await checkRateLimit(request, "stripe-confirm", { limit: 30, windowMs: 60 * 1000 });
    if (!limited.allowed) return rateLimitResponse(limited.retryAfterSeconds);

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(stripeNotConfiguredResponseBody(), { status: 500 });
    }

    const { sessionId } = await request.json().catch(() => ({}));
    if (!sessionId || typeof sessionId !== "string") {
      return NextResponse.json({ message: "sessionId is required" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    const result = await finalizeCheckoutSession(session);

    if (!result.ok) {
      return NextResponse.json(
        { message: result.message, code: result.code, refunded: !!result.refunded },
        { status: STATUS_BY_CODE[result.code] || 400 }
      );
    }

    if (result.alreadyExisted) {
      return NextResponse.json({ booking: result.booking, alreadyExisted: true }, { status: 200 });
    }
    return NextResponse.json({ booking: result.booking }, { status: 201 });
  } catch (error) {
    console.error("❌ Error confirming Stripe payment / creating booking:", error);
    return NextResponse.json(
      { message: "Failed to confirm payment" },
      { status: 500 }
    );
  }
}
