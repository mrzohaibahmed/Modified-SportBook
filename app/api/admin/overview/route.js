import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import Booking from "@/models/Booking";
import { getLocalDateString } from "@/lib/booking-datetime";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export { dynamic };

export async function GET(request) {
  try {
    await requireAdmin(request);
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

    const now = new Date();
    const todayStr = getLocalDateString(now);
    const sevenDaysAgo = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 6
    );
    const sevenDaysAgoStr = getLocalDateString(sevenDaysAgo);
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const startOfTomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );

    const [revenueAgg, totalBookingsAllTime, newBookingsToday, activeUsersAgg] =
      await Promise.all([
      Booking.aggregate([
        { $match: validBookingStatusFilter },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$totalPrice" },
          },
        },
      ]),
      Booking.countDocuments({}),
      Booking.countDocuments({
        ...validBookingStatusFilter,
        createdAt: { $gte: startOfToday, $lt: startOfTomorrow },
      }),
      Booking.aggregate([
        {
          $match: {
            ...validBookingStatusFilter,
            date: { $gte: sevenDaysAgoStr, $lte: todayStr },
          },
        },
        { $group: { _id: "$playerId" } },
        { $count: "count" },
      ]),
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const totalBookings = totalBookingsAllTime || 0;
    const activeUsers =
      activeUsersAgg.length > 0 ? activeUsersAgg[0].count : 0;

    return jsonNoStore(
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
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error in admin overview:", error);
    return jsonNoStore(
      { message: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}

