import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { getAppUrl } from "@/lib/app-url";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// POST /api/stripe/connect/onboarding-link
// Body: { uid: string }
export async function POST(request) {
  try {
    if (!stripe) {
      return NextResponse.json(
        { message: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local" },
        { status: 500 }
      );
    }

    const { uid } = await request.json();
    if (!uid) {
      return NextResponse.json({ message: "uid is required" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await User.findOne({ uid }).lean();
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }
    if (!user.stripeAccountId) {
      return NextResponse.json(
        { message: "No Stripe account found for this owner yet" },
        { status: 400 }
      );
    }

    const baseUrl = getAppUrl(request);

    // Stripe requires owners to complete onboarding to enable charges/payouts.
    const accountLink = await stripe.accountLinks.create({
      account: user.stripeAccountId,
      refresh_url: `${baseUrl}/owner-dashboard?stripe=refresh`,
      return_url: `${baseUrl}/owner-dashboard?stripe=return`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: accountLink.url }, { status: 200 });
  } catch (error) {
    console.error("❌ Error creating Stripe onboarding link:", error);
    return NextResponse.json(
      { message: "Failed to create onboarding link", error: error.message },
      { status: 500 }
    );
  }
}

