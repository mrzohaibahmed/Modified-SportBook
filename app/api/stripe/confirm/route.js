import { NextResponse } from "next/server";
import Stripe from "stripe";
import { finalizeCheckoutSession } from "@/lib/booking/finalize-checkout";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

const STATUS_BY_CODE = {
  not_paid: 400,
  invalid_metadata: 400,
  ground_not_found: 404,
  paid_slots_not_reserved: 409,
  slot_conflict: 409,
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
// never) the webhook fires always converges on exactly one booking.
export async function POST(request) {
  try {
    if (!stripe) {
      return NextResponse.json(
        { message: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local" },
        { status: 500 }
      );
    }

    const { sessionId } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ message: "sessionId is required" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    const result = await finalizeCheckoutSession(session);

    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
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
