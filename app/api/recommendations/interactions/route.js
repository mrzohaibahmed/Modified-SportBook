import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import RecommendationInteraction from "@/models/RecommendationInteraction";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

const ACTIONS = new Set(["shown", "selected", "booked", "ignored", "feedback"]);
const MAX_RECOMMENDED_SLOTS = 50;
const MAX_METADATA_CHARS = 2000;

// POST /api/recommendations/interactions
// The player is always the verified caller -- these rows feed the weekly
// weight retraining, so accepting a client-supplied playerId would let
// anyone poison the model on behalf of other players.
export async function POST(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    await connectToDatabase();

    const body = await request.json().catch(() => ({}));
    const { groundId, date, action, recommendedSlots = [], chosenSlot, metadata = {} } = body || {};

    if (!groundId || !date || !action) {
      return NextResponse.json(
        { message: "Missing required fields: groundId, date, action" },
        { status: 400 }
      );
    }
    if (!mongoose.Types.ObjectId.isValid(groundId) || !ACTIONS.has(action)) {
      return NextResponse.json({ message: "Invalid interaction" }, { status: 400 });
    }
    if (!Array.isArray(recommendedSlots) || recommendedSlots.length > MAX_RECOMMENDED_SLOTS) {
      return NextResponse.json({ message: "Invalid recommendedSlots" }, { status: 400 });
    }

    let safeMetadata = {};
    try {
      if (metadata && typeof metadata === "object" && JSON.stringify(metadata).length <= MAX_METADATA_CHARS) {
        safeMetadata = metadata;
      }
    } catch {
      safeMetadata = {};
    }

    const doc = await RecommendationInteraction.create({
      playerId,
      groundId,
      date: String(date),
      action,
      recommendedSlots,
      chosenSlot,
      metadata: safeMetadata,
    });

    return NextResponse.json({ message: "Interaction logged", id: doc._id }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("Error logging recommendation interaction:", error);
    return NextResponse.json(
      { message: "Failed to log recommendation interaction" },
      { status: 500 }
    );
  }
}
