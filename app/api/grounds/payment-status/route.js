// app/api/grounds/payment-status/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { getStripe } from "@/lib/stripe";
import { getAccountPaymentsReady } from "@/lib/stripe-connect";

export const dynamic = "force-dynamic";

const MAX_IDS = 100;

// Public. Tells pages whether grounds can be booked online right now, i.e.
// whether each owner's Stripe account can receive payments, so players learn
// it before picking slots instead of at checkout.
//
//   GET ?groundId=<id>      -> { acceptsOnlinePayments: true | false | null }
//   GET ?ids=<id>,<id>,...  -> { statuses: { [groundId]: true | false | null } }
//
// null = Stripe couldn't be reached; pages then don't block, and checkout
// still re-checks. Only these booleans are exposed -- never an owner's
// account id or Stripe details. Unknown/unapproved ground ids are omitted
// from `statuses` (and are a 404 for the single-ground form).
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const single = searchParams.get("groundId");

  try {
    const ids = single
      ? [single]
      : [...new Set(String(searchParams.get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean))];
    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id)).slice(0, MAX_IDS);

    if (single && validIds.length === 0) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }
    if (validIds.length === 0) {
      return NextResponse.json({ statuses: {} }, { status: 200 });
    }

    await connectToDatabase();
    const grounds = await Ground.find({ _id: { $in: validIds }, isActive: true }).select("ownerId").lean();
    if (single && grounds.length === 0) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // One Stripe check per owner, not per ground.
    const ownerIds = [...new Set(grounds.map((g) => g.ownerId))];
    const owners = await User.find({ uid: { $in: ownerIds } }).select("uid stripeAccountId").lean();
    const accountByOwner = new Map(owners.map((o) => [o.uid, o.stripeAccountId]));
    const stripe = getStripe();
    const readyByOwner = new Map(
      await Promise.all(
        ownerIds.map(async (uid) => [uid, await getAccountPaymentsReady(stripe, accountByOwner.get(uid))])
      )
    );

    const statuses = Object.fromEntries(grounds.map((g) => [String(g._id), readyByOwner.get(g.ownerId) ?? null]));

    if (single) {
      return NextResponse.json({ acceptsOnlinePayments: statuses[String(grounds[0]._id)] }, { status: 200 });
    }
    return NextResponse.json({ statuses }, { status: 200 });
  } catch (error) {
    console.error("❌ Error checking ground payment status:", error);
    return NextResponse.json(single ? { acceptsOnlinePayments: null } : { statuses: {} }, { status: 200 });
  }
}
