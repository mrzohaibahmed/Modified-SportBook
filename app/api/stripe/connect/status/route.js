import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export const dynamic = "force-dynamic";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// GET /api/stripe/connect/status?uid=<firebaseUid>
export async function GET(request) {
  try {
    if (!stripe) {
      return NextResponse.json(
        { message: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid");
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

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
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
    console.error("❌ Error fetching Stripe Connect status:", error);
    return NextResponse.json(
      { message: "Failed to fetch Stripe status", error: error.message },
      { status: 500 }
    );
  }
}

