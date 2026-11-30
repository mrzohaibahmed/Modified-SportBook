import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import User from "@/models/User";

// Live counts -- never prerender this at build time.
export const dynamic = "force-dynamic";

// GET /api/stats/impact
export async function GET() {
  try {
    await connectToDatabase();

    const [grounds, players, bookings] = await Promise.all([
      Ground.countDocuments({ isActive: true }),
      User.countDocuments({ role: "player" }),
      Booking.countDocuments({ status: { $ne: "cancelled" } }),
    ]);

    return NextResponse.json(
      {
        grounds,
        players,
        bookings,
        cities: 1, // Lahore-only
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Impact stats error:", error);
    return NextResponse.json(
      { message: "Failed to load impact stats" },
      { status: 500 }
    );
  }
}

