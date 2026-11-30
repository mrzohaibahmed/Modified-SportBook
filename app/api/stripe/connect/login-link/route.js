import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";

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

    if (!mongoUser.stripeAccountId) {
      return NextResponse.json(
        { message: "No Stripe account found for this owner yet" },
        { status: 400 }
      );
    }

    const loginLink = await stripe.accounts.createLoginLink(mongoUser.stripeAccountId);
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
