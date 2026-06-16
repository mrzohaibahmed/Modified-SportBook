import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";

export const dynamic = "force-dynamic";

// GET /api/reservations/active?groundId=<id>&date=<YYYY-MM-DD>
// Returns all non-expired reservation holds for a ground/date.
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");

    if (!groundId || !date) {
      return NextResponse.json({ message: "Missing required parameters" }, { status: 400 });
    }

    const now = new Date();
    const reservations = await Reservation.find({
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("reservationGroupId playerId startTime endTime court expiresAt")
      .lean();

    return NextResponse.json({ reservations }, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching active reservations:", error);
    return NextResponse.json(
      { message: "Failed to fetch active reservations", error: error.message },
      { status: 500 }
    );
  }
}

