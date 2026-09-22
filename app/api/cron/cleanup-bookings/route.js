import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

// This route is intended to be triggered by an external cron (e.g. Vercel/Render scheduler)
// It will cancel stale "pending" bookings so their slots become available again.

export async function GET(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const authHeader = request.headers.get("authorization");
    const cronHeader = request.headers.get("x-cron-secret");
    const isAuthorized =
      authHeader === `Bearer ${cronSecret}` || cronHeader === cronSecret;

    if (!isAuthorized) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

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
      { message: "Cron cleanup failed" },
      { status: 500 }
    );
  }
}

