// app/api/grounds/payment-status/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { getStripe } from "@/lib/stripe";
import { getAccountPaymentsReady } from "@/lib/stripe-connect";

export const dynamic = "force-dynamic";

// GET /api/grounds/payment-status?groundId=...
// Public. Tells the ground page whether this ground can be booked online
// right now, i.e. whether its owner's Stripe account can receive payments,
// so players learn it before picking slots instead of at checkout.
//
// Response: { acceptsOnlinePayments: true | false | null }
// (null = Stripe couldn't be reached; the page then doesn't block, and
// checkout still re-checks.) Only this boolean is exposed -- never the
// owner's account id or Stripe details.
export async function GET(request) {
  try {
    const groundId = new URL(request.url).searchParams.get("groundId");
    if (!groundId || !mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    await connectToDatabase();
    const ground = await Ground.findById(groundId).select("ownerId isActive").lean();
    if (!ground || !ground.isActive) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    const owner = await User.findOne({ uid: ground.ownerId }).select("stripeAccountId").lean();
    const acceptsOnlinePayments = await getAccountPaymentsReady(getStripe(), owner?.stripeAccountId);

    return NextResponse.json({ acceptsOnlinePayments }, { status: 200 });
  } catch (error) {
    console.error("❌ Error checking ground payment status:", error);
    return NextResponse.json({ acceptsOnlinePayments: null }, { status: 200 });
  }
}
