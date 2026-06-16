import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { recommendSlotsForGroundDate } from "@/lib/recommendation/slot-recommender";

export const dynamic = "force-dynamic";

// GET /api/recommendations/slots?groundId=<id>&date=<YYYY-MM-DD>&playerId=<uid>
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const selectedDate = searchParams.get("date");
    const playerId = searchParams.get("playerId");

    if (!groundId || !selectedDate) {
      return NextResponse.json(
        { message: "Missing required parameters: groundId and date" },
        { status: 400 }
      );
    }

    const payload = await recommendSlotsForGroundDate({
      groundId,
      selectedDate,
      playerId,
      topN: 2,
    });

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("Error generating slot recommendations:", error);
    return NextResponse.json(
      { message: "Failed to generate slot recommendations", error: error.message },
      { status: 500 }
    );
  }
}
