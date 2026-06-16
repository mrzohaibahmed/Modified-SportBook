import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";

export const dynamic = "force-dynamic";

// GET /api/reservations/mine-active?playerId=<uid>
// Returns the player's most recently updated active reservation group.
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const playerId = (searchParams.get("playerId") || "").trim();

    if (!playerId) {
      return NextResponse.json({ message: "playerId is required" }, { status: 400 });
    }

    const now = new Date();
    const docs = await Reservation.find({
      playerId,
      expiresAt: { $gt: now },
    })
      .select("reservationGroupId groundId date startTime endTime court expiresAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    if (!docs || docs.length === 0) {
      return NextResponse.json({ hasActiveReservation: false }, { status: 200 });
    }

    const groupId = docs[0].reservationGroupId;
    const groupDocs = docs.filter((d) => d.reservationGroupId === groupId);
    const latest = groupDocs[0];

    return NextResponse.json(
      {
        hasActiveReservation: true,
        reservationGroupId: groupId,
        groundId: String(latest.groundId),
        date: latest.date,
        expiresAt: latest.expiresAt,
        slots: groupDocs.map((d) => ({
          startTime: d.startTime,
          endTime: d.endTime,
          court: d.court,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error fetching active reservation for player:", error);
    return NextResponse.json(
      { message: "Failed to fetch active reservation", error: error.message },
      { status: 500 }
    );
  }
}

