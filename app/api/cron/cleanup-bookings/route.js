import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

// This route is intended to be triggered by an external cron (e.g. Vercel/Render scheduler)
// It will cancel stale "pending" bookings so their slots become available again.

export async function GET() {
  try {
    await connectToDatabase();

    const cutoff = new Date(Date.now() - 15 * 60 * 1000); // 15 minutes ago

    const result = await Booking.updateMany(
      {
        status: "pending",
        createdAt: { $lt: cutoff },
      },
      { $set: { status: "cancelled" } }
    );

    return NextResponse.json(
      {
        message: "Stale pending bookings cleanup completed",
        matched: result.matchedCount ?? result.n,
        modified: result.modifiedCount ?? result.nModified,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Cron cleanup error:", error);
    return NextResponse.json(
      { message: "Cron cleanup failed", error: error.message },
      { status: 500 }
    );
  }
}

