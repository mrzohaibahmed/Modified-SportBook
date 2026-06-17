import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import RecommendationInteraction from "@/models/RecommendationInteraction";
import RecommendationWeight from "@/models/RecommendationWeight";
import { DEFAULT_WEIGHTS } from "@/lib/recommendation/slot-recommender";

export const dynamic = "force-dynamic";

function clamp(num, min, max) {
  return Math.min(max, Math.max(min, num));
}

function normalize(weights) {
  const total =
    (weights.history || 0) +
    (weights.peak || 0) +
    (weights.weather || 0) +
    (weights.availability || 0);

  if (total <= 0) return { ...DEFAULT_WEIGHTS };

  return {
    history: (weights.history || 0) / total,
    peak: (weights.peak || 0) / total,
    weather: (weights.weather || 0) / total,
    availability: (weights.availability || 0) / total,
  };
}

// GET /api/cron/recommendation-weights
export async function GET(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const authHeader = request.headers.get("authorization");
    const cronHeader = request.headers.get("x-cron-secret");
    const isAuthorized =
      authHeader === `Bearer ${cronSecret}` || cronHeader === cronSecret;

    if (!isAuthorized) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    const since = new Date();
    since.setDate(since.getDate() - 7);

    const interactions = await RecommendationInteraction.find({
      createdAt: { $gte: since },
      action: { $in: ["selected", "booked"] },
      "chosenSlot.factors": { $exists: true },
    })
      .select("chosenSlot.factors")
      .lean();

    const latest = await RecommendationWeight.findOne({ key: "global-slot-recommendation" })
      .sort({ createdAt: -1 })
      .lean();

    const current = normalize(latest?.weights || DEFAULT_WEIGHTS);

    if (!interactions.length) {
      return NextResponse.json(
        {
          message: "No recent interactions with factor data; keeping existing weights",
          updated: false,
          weights: current,
          interactionsAnalyzed: 0,
        },
        { status: 200 }
      );
    }

    const sums = { history: 0, peak: 0, weather: 0, availability: 0 };

    interactions.forEach((row) => {
      const f = row?.chosenSlot?.factors || {};
      sums.history += Number(f.history) || 0;
      sums.peak += Number(f.peak) || 0;
      sums.weather += Number(f.weather) || 0;
      sums.availability += Number(f.availability) || 0;
    });

    const target = normalize({
      history: sums.history,
      peak: sums.peak,
      weather: sums.weather,
      availability: sums.availability,
    });

    const blended = {
      history: clamp(current.history * 0.7 + target.history * 0.3, 0.05, 0.7),
      peak: clamp(current.peak * 0.7 + target.peak * 0.3, 0.05, 0.7),
      weather: clamp(current.weather * 0.7 + target.weather * 0.3, 0.05, 0.7),
      availability: clamp(current.availability * 0.7 + target.availability * 0.3, 0.05, 0.7),
    };

    const nextWeights = normalize(blended);

    const saved = await RecommendationWeight.create({
      key: "global-slot-recommendation",
      weights: nextWeights,
      version: (latest?.version || 0) + 1,
      lastEvaluatedAt: new Date(),
      notes: `Weekly retrain using ${interactions.length} interactions`,
    });

    return NextResponse.json(
      {
        message: "Recommendation weights updated",
        updated: true,
        interactionsAnalyzed: interactions.length,
        previousWeights: current,
        newWeights: saved.weights,
        version: saved.version,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating recommendation weights:", error);
    return NextResponse.json(
      { message: "Failed to update recommendation weights", error: error.message },
      { status: 500 }
    );
  }
}
