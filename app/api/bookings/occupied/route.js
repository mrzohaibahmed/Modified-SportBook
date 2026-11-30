import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/bookings/occupied?groundId=<id>&date=<YYYY-MM-DD>
//
// Public: which court/time slots are already booked on a ground for a day.
// Deliberately returns ONLY slot times -- no player ids, names, emails,
// prices or payment references -- so the booking grid can be drawn by
// anyone without exposing other players' bookings.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");

    if (!groundId || !mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "A valid groundId is required" }, { status: 400 });
    }
    if (!date || !DATE_RE.test(date)) {
      return NextResponse.json({ message: "date must be YYYY-MM-DD" }, { status: 400 });
    }

    await connectToDatabase();
    const bookings = await Booking.find({
      groundId,
      date,
      status: { $ne: "cancelled" },
    })
      .select("date status slots startTime endTime court -_id")
      .lean();

    const occupied = bookings.map((b) => ({
      date: b.date,
      status: b.status,
      slots: Array.isArray(b.slots) && b.slots.length > 0
        ? b.slots.map((s) => ({ startTime: s.startTime, endTime: s.endTime, court: s.court }))
        : b.startTime
          ? [{ startTime: b.startTime, endTime: b.endTime, court: b.court }]
          : [],
    }));

    return NextResponse.json(occupied, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching occupied slots:", error);
    return NextResponse.json({ message: "Failed to fetch booked slots" }, { status: 500 });
  }
}
