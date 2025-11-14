import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";

// GET /api/availability?groundId=<id>&date=<date>&startTime=<time>&court=<court>
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");
    const startTime = searchParams.get("startTime");
    const court = searchParams.get("court");

    if (!groundId || !date || !startTime || !court) {
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 }
      );
    }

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

    const isAvailable = !existingBooking && !timeBlock;

    return NextResponse.json({
      isAvailable,
      reason: timeBlock ? timeBlock.reason : null,
      blockedBy: timeBlock ? "owner" : existingBooking ? "booking" : null
    }, { status: 200 });

  } catch (error) {
    console.error("❌ Error checking availability:", error);
    return NextResponse.json(
      { message: "Failed to check availability", error: error.message },
      { status: 500 }
    );
  }
}
