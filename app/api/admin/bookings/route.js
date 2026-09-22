import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import User from "@/models/User";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export { dynamic };

const SYSTEM_COMMISSION_RATE = 0.1;

function formatSlots(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return "—";
  return slots
    .map((s) => `Court ${s.court}: ${s.startTime}–${s.endTime}`)
    .join(", ");
}

function getPaymentStatus(booking) {
  if (booking.status === "cancelled" || booking.status === "canceled") {
    return "cancelled";
  }
  if (booking.paymentIntentId) return "paid";
  if (booking.status === "confirmed" || booking.status === "completed") return "confirmed";
  return "pending";
}

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();

    const bookings = await Booking.find().sort({ createdAt: -1 }).lean();

    const userIds = [
      ...new Set(
        bookings.flatMap((b) => [b.playerId, b.ownerId]).filter(Boolean)
      ),
    ];

    const users = userIds.length
      ? await User.find({ uid: { $in: userIds } })
          .select("uid name email")
          .lean()
      : [];

    const userByUid = Object.fromEntries(users.map((u) => [u.uid, u]));

    const resultBookings = bookings.map((b) => {
      const totalPrice = Number(b.totalPrice || 0);
      const platformFee = Math.round(totalPrice * SYSTEM_COMMISSION_RATE);
      const ownerPayout = totalPrice - platformFee;
      const player = userByUid[b.playerId];
      const owner = userByUid[b.ownerId];
      const paymentStatus = getPaymentStatus(b);
      const createdAt =
        b.createdAt instanceof Date
          ? b.createdAt.toISOString()
          : b.createdAt || "";

      return {
        id: b._id.toString(),
        bookingId: b._id.toString().slice(-8).toUpperCase(),
        groundName: b.groundName || "—",
        playerName: player?.name || "Unknown Player",
        playerEmail: player?.email || "—",
        ownerName: owner?.name || "Unknown Owner",
        ownerEmail: owner?.email || "—",
        bookingDate: b.date || "—",
        slots: b.slots || [],
        slotsSummary: formatSlots(b.slots),
        totalPrice,
        platformFee,
        ownerPayout,
        commissionRate: SYSTEM_COMMISSION_RATE,
        paymentMethod: b.paymentIntentId ? "Stripe" : "Manual",
        paymentStatus,
        transactionId: b.paymentIntentId || "",
        bookingStatus: b.status || "pending",
        transactionDate: createdAt
          ? createdAt.split("T")[0]
          : "—",
        transactionTime: createdAt
          ? new Date(createdAt).toLocaleTimeString("en-PK", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "—",
        createdAt,
        updatedAt:
          b.updatedAt instanceof Date
            ? b.updatedAt.toISOString()
            : b.updatedAt || "",
      };
    });

    const activeBookings = resultBookings.filter(
      (b) => b.bookingStatus !== "cancelled" && b.bookingStatus !== "canceled"
    );

    const summary = {
      totalBookings: resultBookings.length,
      paidBookings: resultBookings.filter((b) => b.paymentStatus === "paid")
        .length,
      cancelledBookings: resultBookings.filter(
        (b) => b.bookingStatus === "cancelled" || b.bookingStatus === "canceled"
      ).length,
      totalRevenue: activeBookings.reduce((sum, b) => sum + b.totalPrice, 0),
      totalCommission: activeBookings.reduce((sum, b) => sum + b.platformFee, 0),
      totalOwnerPayout: activeBookings.reduce((sum, b) => sum + b.ownerPayout, 0),
    };

    return jsonNoStore(
      { bookings: resultBookings, summary },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error loading admin bookings:", error);
    return jsonNoStore(
      { message: "Failed to load bookings" },
      { status: 500 }
    );
  }
}
