import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { recommendSlotsForGroundDate } from "@/lib/recommendation/slot-recommender";
import { getOptionalToken } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/recommendations/slots?groundId=<id>&date=<YYYY-MM-DD>
// Personalisation (booking-history weighting) uses the verified caller
// only; a playerId query parameter is ignored so nobody can probe another
// player's booking patterns.
export async function GET(request) {
  try {
    const [viewer] = await Promise.all([getOptionalToken(request), connectToDatabase()]);

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const selectedDate = searchParams.get("date");

    if (!groundId || !selectedDate) {
      return NextResponse.json(
        { message: "Missing required parameters: groundId and date" },
        { status: 400 }
      );
    }

    const payload = await recommendSlotsForGroundDate({
      groundId,
      selectedDate,
      playerId: viewer?.uid || null,
      topN: 2,
    });

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("Error generating slot recommendations:", error);
    return NextResponse.json(
      { message: "Failed to generate slot recommendations" },
      { status: 500 }
    );
  }
}
