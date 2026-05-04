import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import Booking from "@/models/Booking";

export async function GET() {
  try {
    await connectToDatabase();
    const validBookingStatusFilter = {
      status: { $nin: ["cancelled", "canceled"] },
    };

    const [pendingGrounds, verifiedGrounds, ownerCount, playerCount] =
      await Promise.all([
        Ground.countDocuments({ isActive: false }),
        Ground.countDocuments({ isActive: true }),
        User.countDocuments({ role: "owner" }),
        User.countDocuments({ role: "player" }),
      ]);

    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const sevenDaysAgo = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 7
    );
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split("T")[0];

    const [revenueAgg, newBookingsToday, activeUsersAgg] = await Promise.all([
      Booking.aggregate([
        { $match: validBookingStatusFilter },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$totalPrice" },
            totalBookings: { $sum: 1 },
          },
        },
      ]),
      Booking.countDocuments({ date: todayStr }),
      Booking.aggregate([
        { $match: { date: { $gte: sevenDaysAgoStr } } },
        { $group: { _id: "$playerId" } },
        { $count: "count" },
      ]),
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const totalBookings = revenueAgg[0]?.totalBookings || 0;
    const activeUsers =
      activeUsersAgg.length > 0 ? activeUsersAgg[0].count : 0;

    return NextResponse.json(
      {
        pendingGrounds,
        verifiedGrounds,
        totalOwners: ownerCount,
        totalPlayers: playerCount,
        totalBookings,
        totalRevenue,
        newBookingsToday,
        activeUsersRecent: activeUsers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error in admin overview:", error);
    return NextResponse.json(
      { message: "Failed to load admin overview", error: error.message },
      { status: 500 }
    );
  }
}

