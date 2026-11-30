import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/reservations/group?reservationGroupId=<id>&groundId=<id>&date=<YYYY-MM-DD>
// Used to validate and restore a booking draft from the caller's own
// active reservation group. The player is always the verified caller; a
// playerId query parameter is ignored.
export async function GET(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const reservationGroupId = (searchParams.get("reservationGroupId") || "").trim();
    const groundId = (searchParams.get("groundId") || "").trim();
    const date = (searchParams.get("date") || "").trim();

    if (!reservationGroupId || !groundId || !date) {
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
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error fetching reservation group:", error);
    return NextResponse.json(
      { message: "Failed to fetch reservation group" },
      { status: 500 }
    );
  }
}
