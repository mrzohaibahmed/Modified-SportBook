import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

/**
 * One-time fix for E11000 duplicate key on index groundId_1_date_1_startTime_1_court_1.
 * Call GET /api/admin/drop-old-booking-index once to drop the legacy index.
 * After that, Stripe confirm will create bookings without duplicate key errors.
 */
export async function GET() {
  try {
    await connectToDatabase();
    await Booking.collection.dropIndex("groundId_1_date_1_startTime_1_court_1");
    return NextResponse.json(
      { message: "Legacy booking index dropped successfully." },
      { status: 200 }
    );
  } catch (e) {
    if (e.code === 27) {
      return NextResponse.json(
        { message: "Index already removed or not found (no action needed)." },
        { status: 200 }
      );
    }
    console.error("Drop old booking index error:", e);
    return NextResponse.json(
      { message: "Failed to drop index", error: e.message },
      { status: 500 }
    );
  }
}
