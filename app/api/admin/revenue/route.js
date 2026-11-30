import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export { dynamic };

const SYSTEM_COMMISSION_RATE = 0.1;

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();
    const validBookingStatusFilter = {
      status: { $nin: ["cancelled", "canceled"] },
    };

    // Group by year-month based on booking date (YYYY-MM-DD)
    const [monthlyAgg, allTimeAgg] = await Promise.all([
      Booking.aggregate([
        {
          // Revenue = money actually kept: charge minus refunds. Refunded
          // cancellations count 0; cancellations that were never refunded
          // (before automatic refunds existed) still count, as in Stripe.
          $project: {
            totalPrice: { $subtract: ["$totalPrice", { $ifNull: ["$refundAmount", 0] }] },
            isActive: { $cond: [{ $in: ["$status", ["cancelled", "canceled"]] }, 0, 1] },
            date: 1,
            month: { $substr: ["$date", 0, 7] }, // "YYYY-MM"
          },
        },
        {
          $group: {
            _id: "$month",
            totalRevenue: { $sum: "$totalPrice" },
            bookings: { $sum: "$isActive" },
          },
        },
        // Latest months first (YYYY-MM sorts correctly as strings), then take 6.
        { $sort: { _id: -1 } },
        { $limit: 6 },
      ]),
      Booking.aggregate([
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: { $subtract: ["$totalPrice", { $ifNull: ["$refundAmount", 0] }] } },
            totalBookings: {
              $sum: { $cond: [{ $in: ["$status", ["cancelled", "canceled"]] }, 0, 1] },
            },
          },
        },
      ]),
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

    const allTimeRevenue = allTimeAgg[0]?.totalRevenue || 0;
    const allTimeBookings = allTimeAgg[0]?.totalBookings || 0;
    const totals = {
      totalRevenue: allTimeRevenue,
      totalSystemCommission: allTimeRevenue * SYSTEM_COMMISSION_RATE,
      totalOwnerEarnings: allTimeRevenue * (1 - SYSTEM_COMMISSION_RATE),
      totalBookings: allTimeBookings,
    };

    return jsonNoStore(
      {
        monthly,
        totals,
        commissionRate: SYSTEM_COMMISSION_RATE,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error loading revenue analytics:", error);
    return jsonNoStore(
      { message: "Failed to load revenue analytics" },
      { status: 500 }
    );
  }
}

