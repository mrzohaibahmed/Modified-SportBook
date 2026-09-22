import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

/**
 * POST /api/reservations/release
 * Body: { reservationGroupId: string }
 *
 * Releases the caller's own holds in the group. The player is always taken
 * from the verified identity, never the request body -- otherwise a caller
 * who only knew a reservationGroupId could release another player's holds.
 */
export async function POST(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const reservationGroupId = String(body.reservationGroupId || "").trim();

    if (!reservationGroupId) {
      return NextResponse.json({ message: "reservationGroupId is required" }, { status: 400 });
    }

    await connectToDatabase();

    const result = await Reservation.deleteMany({ reservationGroupId, playerId });
    return NextResponse.json({ released: result.deletedCount || 0 }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error releasing reservations:", error);
    return NextResponse.json(
      { message: "Failed to release slots" },
      { status: 500 }
    );
  }
}

