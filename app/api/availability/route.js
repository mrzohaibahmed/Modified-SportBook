import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";
import Reservation from "@/models/Reservation";
import { getOptionalToken } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

// GET /api/availability?groundId=<id>&date=<date>&startTime=<time>&court=<court>
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");
    const startTime = searchParams.get("startTime");
    const court = searchParams.get("court");
    // "Reserved by you" is decided from the verified caller, never from a
    // playerId query parameter (which would reveal whether any given
    // player holds a slot).
    const viewer = await getOptionalToken(request);
    const playerId = viewer?.uid || null;

    if (!groundId || !date || !startTime || !court) {
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 }
      );
    }

    const now = new Date();

    // Check for existing bookings in slots array
    const existingBooking = await Booking.findOne({
      groundId,
      date,
      "slots": { $elemMatch: { startTime, court: parseInt(court) } },
      status: { $in: ["confirmed", "pending"] }
    });

    // Check for time blocks
    // Check for time blocks
    const timeBlock = await TimeBlock.findOne({
      groundId,
      date,
      startTime,
      court: parseInt(court),
      isActive: true
    });

    // Check for active reservations (temporary holds)
    const reservation = await Reservation.findOne({
      groundId,
      date,
      startTime,
      court: parseInt(court),
      expiresAt: { $gt: now },
    }).lean();

    const reservedByYou = !!reservation && !!playerId && reservation.playerId === playerId;

    // If the hold belongs to this player, treat the slot as available to them.
    // Other users' holds still block.
    const isAvailable =
      !existingBooking && !timeBlock && (!reservation || reservedByYou);

    return NextResponse.json({
      isAvailable,
      reason: timeBlock ? timeBlock.reason : null,
      blockedBy: timeBlock ? "owner" : existingBooking ? "booking" : reservation ? "reservation" : null,
      reservedByYou,
    }, { status: 200 });

  } catch (error) {
    console.error("❌ Error checking availability:", error);
    return NextResponse.json(
      { message: "Failed to check availability" },
      { status: 500 }
    );
  }
}
