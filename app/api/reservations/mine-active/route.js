import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/reservations/mine-active
// Returns the caller's most recently updated active reservation group.
export async function GET(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    await connectToDatabase();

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
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error fetching active reservation for player:", error);
    return NextResponse.json(
      { message: "Failed to fetch active reservation" },
      { status: 500 }
    );
  }
}

