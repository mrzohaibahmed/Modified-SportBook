import { NextResponse } from "next/server";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { getAppUrl } from "@/lib/app-url";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";

// POST /api/stripe/connect/onboarding-link
// Creates an onboarding link for the CALLER's own connected account only.
// Any uid in the body is ignored -- an onboarding link lets whoever opens it
// fill in identity and bank details, so it must never be issued for another
// owner's account.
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

    const baseUrl = getAppUrl(request);
    const accountLink = await stripe.accountLinks.create({
      account: mongoUser.stripeAccountId,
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
      { message: "Failed to create onboarding link" },
      { status: 500 }
    );
  }
}
