import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";
import { retrieveOwnerAccount, isAccountPaymentReady } from "@/lib/stripe-connect";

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

    // A saved account that doesn't exist in this Stripe mode (e.g. a test
    // account after switching to live keys) counts as "no account", so the
    // dashboard offers setup -- which creates a fresh one.
    const account = await retrieveOwnerAccount(stripe, mongoUser.stripeAccountId);
    if (!account) {
      return NextResponse.json(
        {
          hasAccount: false,
          stripeAccountId: null,
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: false,
          paymentsReady: false,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        hasAccount: true,
        stripeAccountId: account.id,
        charges_enabled: !!account.charges_enabled,
        payouts_enabled: !!account.payouts_enabled,
        details_submitted: !!account.details_submitted,
        // Whether players can pay for this owner's grounds right now.
        paymentsReady: isAccountPaymentReady(account),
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
