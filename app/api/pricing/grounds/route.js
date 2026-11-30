import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { getPeakHourScores } from "@/lib/recommendation/slot-recommender";
import { fetchLahoreWeather, computeDynamicPrice } from "@/lib/dynamic-pricing";
import { getLocalDateString, getLocalHour } from "@/lib/booking-datetime";

export const dynamic = "force-dynamic";

const MAX_IDS = 200;

// GET /api/pricing/grounds?ids=<id>,<id>,...
//
// Current per-hour price for many grounds in ONE request (the browse and
// dashboard pages used to call /api/pricing/ground once per ground, each
// repeating the same database, weather and demand lookups).
// Response: { prices: { [groundId]: { isDynamic, basePrice, pricePerHour, multiplier?, factors? } } }
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = [
      ...new Set(
        String(searchParams.get("ids") || "")
          .split(",")
          .map((s) => s.trim())
          .filter((s) => mongoose.Types.ObjectId.isValid(s))
      ),
    ].slice(0, MAX_IDS);

    if (ids.length === 0) {
      return NextResponse.json({ prices: {} }, { status: 200 });
    }

    await connectToDatabase();
    const grounds = await Ground.find({ _id: { $in: ids } }).select("ownerId pricePerHour").lean();
    const dynamicOwners = new Set(
      (
        await User.find({
          uid: { $in: [...new Set(grounds.map((g) => g.ownerId))] },
          dynamicPricingEnabled: true,
        })
          .select("uid")
          .lean()
      ).map((u) => u.uid)
    );

    const today = getLocalDateString();
    const browseStartTime = `${String(getLocalHour()).padStart(2, "0")}:00`;
    const needsLiveInputs = grounds.some((g) => dynamicOwners.has(g.ownerId));
    const [weather, peakScores] = needsLiveInputs
      ? await Promise.all([fetchLahoreWeather(), getPeakHourScores()])
      : [null, null];

    const prices = {};
    for (const g of grounds) {
      const basePrice = g.pricePerHour;
      if (!dynamicOwners.has(g.ownerId)) {
        prices[String(g._id)] = { isDynamic: false, basePrice, pricePerHour: basePrice };
        continue;
      }
      const { dynamicPrice, multiplier, factors } = computeDynamicPrice(
        basePrice,
        weather,
        peakScores,
        today,
        browseStartTime,
        true
      );
      prices[String(g._id)] = { isDynamic: true, basePrice, pricePerHour: dynamicPrice, multiplier, factors };
    }

    return NextResponse.json({ prices }, { status: 200 });
  } catch (error) {
    console.error("❌ Error computing batch pricing:", error);
    return NextResponse.json({ message: "Failed to compute pricing" }, { status: 500 });
  }
}
