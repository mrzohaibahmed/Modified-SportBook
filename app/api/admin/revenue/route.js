import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

const SYSTEM_COMMISSION_RATE = 0.1;

export async function GET() {
  try {
    await connectToDatabase();

    // Group by year-month based on booking date (YYYY-MM-DD)
    const monthlyAgg = await Booking.aggregate([
      {
        // Exclude cancelled bookings so revenue only reflects valid/active bookings.
        $match: {
          status: { $nin: ["cancelled", "canceled"] },
        },
      },
      {
        $project: {
          totalPrice: 1,
          date: 1,
          month: { $substr: ["$date", 0, 7] }, // "YYYY-MM"
        },
      },
      {
        $group: {
          _id: "$month",
          totalRevenue: { $sum: "$totalPrice" },
          bookings: { $sum: 1 },
        },
      },
      // Latest months first (YYYY-MM sorts correctly as strings), then take 6.
      { $sort: { _id: -1 } },
      { $limit: 6 },
    ]);

    // Oldest → newest so line/bar charts read left-to-right in time order.
    const monthly = [...monthlyAgg]
      .reverse()
      .map((m) => {
        const totalRevenue = m.totalRevenue || 0;
        const bookings = m.bookings || 0;
        const systemCommission = totalRevenue * SYSTEM_COMMISSION_RATE;
        const ownerEarnings = totalRevenue - systemCommission;

        return {
          month: m._id,
          totalRevenue,
          systemCommission,
          ownerEarnings,
          bookings,
        };
      });

    const totals = monthly.reduce(
      (acc, m) => {
        acc.totalRevenue += m.totalRevenue;
        acc.totalSystemCommission += m.systemCommission;
        acc.totalOwnerEarnings += m.ownerEarnings;
        acc.totalBookings += m.bookings;
        return acc;
      },
      {
        totalRevenue: 0,
        totalSystemCommission: 0,
        totalOwnerEarnings: 0,
        totalBookings: 0,
      }
    );

    return NextResponse.json(
      {
        monthly,
        totals,
        commissionRate: SYSTEM_COMMISSION_RATE,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error loading revenue analytics:", error);
    return NextResponse.json(
      { message: "Failed to load revenue analytics", error: error.message },
      { status: 500 }
    );
  }
}

