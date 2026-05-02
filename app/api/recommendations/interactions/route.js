import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import RecommendationInteraction from "@/models/RecommendationInteraction";

// POST /api/recommendations/interactions
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
      playerId,
      groundId,
      date,
      action,
      recommendedSlots = [],
      chosenSlot,
      metadata = {},
    } = body || {};

    if (!playerId || !groundId || !date || !action) {
      return NextResponse.json(
        { message: "Missing required fields: playerId, groundId, date, action" },
        { status: 400 }
      );
    }

    const doc = await RecommendationInteraction.create({
      playerId,
      groundId,
      date,
      action,
      recommendedSlots,
      chosenSlot,
      metadata,
    });

    return NextResponse.json({ message: "Interaction logged", id: doc._id }, { status: 201 });
  } catch (error) {
    console.error("Error logging recommendation interaction:", error);
    return NextResponse.json(
      { message: "Failed to log recommendation interaction", error: error.message },
      { status: 500 }
    );
  }
}
