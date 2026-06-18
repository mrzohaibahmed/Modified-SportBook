import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getPeakHourScores } from "@/lib/recommendation/slot-recommender";
import {
  fetchLahoreWeather,
  computeDynamicPrice,
  buildSlotPricesForDate,
  isSameDayBooking,
} from "@/lib/dynamic-pricing";
import { getLocalDateString } from "@/lib/booking-datetime";
import Ground from "@/models/Ground";
import User from "@/models/User";

export const dynamic = "force-dynamic";

// GET /api/pricing/ground?groundId=<id>&date=<YYYY-MM-DD>&startTime=<HH:MM>
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const bookingDate = (searchParams.get("date") || "").trim() || getLocalDateString();
    const startTime = (searchParams.get("startTime") || "").trim() || null;
    const dateParamProvided = !!searchParams.get("date");

    if (!groundId) {
      return NextResponse.json(
        { message: "groundId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json(
        { message: "Ground not found" },
        { status: 404 }
      );
    }

    const owner = await User.findOne({ uid: ground.ownerId }).lean();
    const basePrice = ground.pricePerHour;
    const dynamicPricingEnabled = !!owner?.dynamicPricingEnabled;
    const sameDay = isSameDayBooking(bookingDate);

    if (!dynamicPricingEnabled || !sameDay) {
      const payload = {
        groundId,
        isDynamic: false,
        pricePerHour: basePrice,
        basePrice,
        date: bookingDate,
      };
      if (dateParamProvided) {
        const slotPrices = {};
        for (let hour = 0; hour < 24; hour++) {
          const st = `${String(hour).padStart(2, "0")}:00`;
          slotPrices[st] = basePrice;
        }
        payload.slotPrices = slotPrices;
      }
      return NextResponse.json(payload, { status: 200 });
    }

    const [weather, peakScores] = await Promise.all([
      fetchLahoreWeather(),
      getPeakHourScores(),
    ]);

    if (startTime) {
      const { dynamicPrice, multiplier, factors } = computeDynamicPrice(
        basePrice,
        weather,
        peakScores,
        bookingDate,
        startTime,
        dynamicPricingEnabled
      );
      return NextResponse.json(
        {
          groundId,
          isDynamic: true,
          basePrice,
          pricePerHour: dynamicPrice,
          multiplier,
          weather,
          factors,
          date: bookingDate,
          startTime,
        },
        { status: 200 }
      );
    }

    const browseStartTime = `${String(new Date().getHours()).padStart(2, "0")}:00`;
    const { dynamicPrice, multiplier, factors } = computeDynamicPrice(
      basePrice,
      weather,
      peakScores,
      bookingDate,
      browseStartTime,
      dynamicPricingEnabled
    );

    const response = {
      groundId,
      isDynamic: true,
      basePrice,
      pricePerHour: dynamicPrice,
      multiplier,
      weather,
      factors,
      date: bookingDate,
    };

    if (dateParamProvided) {
      response.slotPrices = buildSlotPricesForDate(
        basePrice,
        weather,
        peakScores,
        bookingDate,
        dynamicPricingEnabled
      );
    }

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("❌ Error computing dynamic pricing:", error);
    return NextResponse.json(
      { message: "Failed to compute pricing", error: error.message },
      { status: 500 }
    );
  }
}
