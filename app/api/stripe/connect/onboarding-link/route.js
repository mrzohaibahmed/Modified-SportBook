import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { getAppUrl } from "@/lib/app-url";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";
import { ensureOwnerAccount } from "@/lib/stripe-connect";

// POST /api/stripe/connect/onboarding-link
// Returns a Stripe onboarding link for the CALLER's own connected account.
// The account is always taken from the verified owner's own record -- any
// uid in the body is ignored. If the owner has no usable account (creating
// it at signup failed, or the saved one doesn't exist in this Stripe mode,
// e.g. after switching from test to live keys), a new one is created here,
// so an owner can always set up payouts from the dashboard.
export async function POST(request) {
  try {
    const { mongoUser } = await requireOwner(request);

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(stripeNotConfiguredResponseBody(), { status: 500 });
    }

    const { account } = await ensureOwnerAccount(stripe, mongoUser);

    const baseUrl = getAppUrl(request);
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${baseUrl}/owner-dashboard?stripe=refresh`,
      return_url: `${baseUrl}/owner-dashboard?stripe=return`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: accountLink.url }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error creating Stripe onboarding link:", error);
    return NextResponse.json(
      { message: "Couldn't start Stripe setup. Please try again in a few minutes." },
      { status: 500 }
    );
  }
}
