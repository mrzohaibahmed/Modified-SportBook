import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/stripe/connect/status
// Reports the CALLER's own Stripe Connect status. A ?uid= query parameter
// is ignored (kept only so older clients keep working).
export async function GET(request) {
  try {
    const { mongoUser } = await requireOwner(request);

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(stripeNotConfiguredResponseBody(), { status: 500 });
    }

    if (!mongoUser.stripeAccountId) {
      return NextResponse.json(
        {
          hasAccount: false,
          stripeAccountId: null,
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: false,
        },
        { status: 200 }
      );
    }

    const account = await stripe.accounts.retrieve(mongoUser.stripeAccountId);
    return NextResponse.json(
      {
        hasAccount: true,
        stripeAccountId: account.id,
        charges_enabled: !!account.charges_enabled,
        payouts_enabled: !!account.payouts_enabled,
        details_submitted: !!account.details_submitted,
        requirements: account.requirements,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error fetching Stripe Connect status:", error);
    return NextResponse.json(
      { message: "Failed to fetch Stripe status" },
      { status: 500 }
    );
  }
}
