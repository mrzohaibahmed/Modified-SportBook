import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import { getOptionalToken } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/reservations/active?groundId=<id>&date=<YYYY-MM-DD>
// Returns all non-expired reservation holds for a ground/date.
//
// Public, but other players' identities are never exposed: playerId and
// reservationGroupId are only included on holds that belong to the
// signed-in caller (so the UI can show "reserved by you").
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");

    if (!groundId || !date) {
      return NextResponse.json({ message: "Missing required parameters" }, { status: 400 });
    }

    const [viewer] = await Promise.all([getOptionalToken(request), connectToDatabase()]);

    const now = new Date();
    const holds = await Reservation.find({
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("reservationGroupId playerId startTime endTime court expiresAt")
      .lean();

    const reservations = holds.map((r) => {
      const mine = !!viewer && r.playerId === viewer.uid;
      return {
        startTime: r.startTime,
        endTime: r.endTime,
        court: r.court,
        expiresAt: r.expiresAt,
        ...(mine ? { playerId: r.playerId, reservationGroupId: r.reservationGroupId } : {}),
      };
    });

    return NextResponse.json({ reservations }, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching active reservations:", error);
    return NextResponse.json(
      { message: "Failed to fetch active reservations" },
      { status: 500 }
    );
  }
}
