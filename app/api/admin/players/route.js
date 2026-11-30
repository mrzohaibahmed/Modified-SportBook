import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export { dynamic };

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();

    const players = await User.find({ role: "player" }).lean();
    const uids = players.map((p) => p.uid);

    const bookingAgg =
      uids.length === 0
        ? []
        : await Booking.aggregate([
            { $match: { playerId: { $in: uids } } },
            {
              $group: {
                _id: "$playerId",
                totalBookings: { $sum: 1 },
                lastBooking: { $max: "$date" },
              },
            },
          ]);

    const statsByPlayerId = new Map(
      bookingAgg.map((b) => [
        b._id,
        { totalBookings: b.totalBookings, lastBooking: b.lastBooking },
      ])
    );

    const resultPlayers = players.map((p) => {
      const stats = statsByPlayerId.get(p.uid) || {
        totalBookings: 0,
        lastBooking: null,
      };
      const created =
        p.createdAt instanceof Date
          ? p.createdAt.toISOString().split("T")[0]
          : "";

      return {
        id: p._id.toString(),
        name: p.name || "Player",
        email: p.email,
        phone: "", // Not stored in schema
        registeredDate: created,
        totalBookings: stats.totalBookings,
        favoriteGrounds: Array.isArray(p.favoriteGrounds)
          ? p.favoriteGrounds.length
          : 0,
        status: p.suspended ? "suspended" : "active",
        lastBooking: stats.lastBooking || "-",
      };
    });

    const totalPlayers = resultPlayers.length;
    const totalBookings = resultPlayers.reduce(
      (sum, p) => sum + p.totalBookings,
      0
    );

    const summary = {
      totalPlayers,
      activePlayers: resultPlayers.filter((p) => p.status === "active").length,
      totalBookings,
      avgBookingsPerPlayer:
        totalPlayers > 0 ? Math.round(totalBookings / totalPlayers) : 0,
    };

    return jsonNoStore(
      { players: resultPlayers, summary },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error in admin players list:", error);
    return jsonNoStore(
      { message: "Failed to load players" },
      { status: 500 }
    );
  }
}

