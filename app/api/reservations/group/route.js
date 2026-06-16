import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";

export const dynamic = "force-dynamic";

// GET /api/reservations/group?reservationGroupId=<id>&playerId=<uid>&groundId=<id>&date=<YYYY-MM-DD>
// Used to validate and restore a booking draft from an active reservation group.
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const reservationGroupId = (searchParams.get("reservationGroupId") || "").trim();
    const playerId = (searchParams.get("playerId") || "").trim();
    const groundId = (searchParams.get("groundId") || "").trim();
    const date = (searchParams.get("date") || "").trim();

    if (!reservationGroupId || !playerId || !groundId || !date) {
      return NextResponse.json({ message: "Missing required parameters" }, { status: 400 });
    }

    const now = new Date();
    const docs = await Reservation.find({
      reservationGroupId,
      playerId,
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("startTime endTime court expiresAt")
      .lean();

    if (!docs || docs.length === 0) {
      return NextResponse.json({ message: "Reservation group expired" }, { status: 404 });
    }

    const expiresAt = docs[0]?.expiresAt || null;
    const slots = docs.map((d) => ({
      startTime: d.startTime,
      endTime: d.endTime,
      court: d.court,
    }));

    return NextResponse.json(
      { reservationGroupId, expiresAt, slots },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error fetching reservation group:", error);
    return NextResponse.json(
      { message: "Failed to fetch reservation group", error: error.message },
      { status: 500 }
    );
  }
}

