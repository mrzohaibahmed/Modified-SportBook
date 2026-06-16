import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";

/**
 * POST /api/reservations/release
 * Body: { reservationGroupId: string, playerId?: string }
 *
 * Releases all holds in the group. If playerId is provided, only releases holds owned by that player.
 * (We keep it optional so payment cancel / passive cleanup can still work if needed.)
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const reservationGroupId = String(body.reservationGroupId || "").trim();
    const playerId = body.playerId ? String(body.playerId).trim() : null;

    if (!reservationGroupId) {
      return NextResponse.json({ message: "reservationGroupId is required" }, { status: 400 });
    }

    await connectToDatabase();

    const query = { reservationGroupId };
    if (playerId) query.playerId = playerId;

    const result = await Reservation.deleteMany(query);
    return NextResponse.json({ released: result.deletedCount || 0 }, { status: 200 });
  } catch (error) {
    console.error("❌ Error releasing reservations:", error);
    return NextResponse.json(
      { message: "Failed to release slots", error: error.message },
      { status: 500 }
    );
  }
}

