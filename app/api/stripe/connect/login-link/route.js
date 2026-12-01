import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";
import { retrieveOwnerAccount } from "@/lib/stripe-connect";

// POST /api/stripe/connect/login-link
// Returns a Stripe Express dashboard login link for the CALLER's own
// connected account. The account is always taken from the verified owner's
// own record -- any uid in the body is ignored, otherwise anyone could open
// another owner's payout dashboard.
export async function POST(request) {
  try {
    const { mongoUser } = await requireOwner(request);

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(stripeNotConfiguredResponseBody(), { status: 500 });
    }

    const account = await retrieveOwnerAccount(stripe, mongoUser.stripeAccountId);
    if (!account) {
      return NextResponse.json(
        { message: "Set up Stripe payouts first, then you can open your Stripe dashboard." },
        { status: 400 }
      );
    }

    const loginLink = await stripe.accounts.createLoginLink(account.id);
    return NextResponse.json({ url: loginLink.url }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error creating Stripe dashboard login link:", error);
    return NextResponse.json(
      { message: "Failed to create dashboard login link" },
      { status: 500 }
    );
  }
}
