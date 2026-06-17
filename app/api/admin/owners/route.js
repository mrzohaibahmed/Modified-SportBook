import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";

export { dynamic };

export async function GET() {
  try {
    await connectToDatabase();

    const owners = await User.find({ role: "owner" }).lean();
    const uids = owners.map((o) => o.uid);

    const [groundAgg, bookingAgg] = await Promise.all([
      uids.length === 0
        ? []
        : Ground.aggregate([
            { $match: { ownerId: { $in: uids } } },
            {
              $group: {
                _id: "$ownerId",
                groundsCount: { $sum: 1 },
              },
            },
          ]),
      uids.length === 0
        ? []
        : Booking.aggregate([
            { $match: { ownerId: { $in: uids } } },
            {
              $group: {
                _id: "$ownerId",
                totalBookings: { $sum: 1 },
              },
            },
          ]),
    ]);

    const groundsByOwner = new Map(
      groundAgg.map((g) => [g._id, g.groundsCount])
    );
    const bookingsByOwner = new Map(
      bookingAgg.map((b) => [b._id, b.totalBookings])
    );

    const resultOwners = owners.map((o) => {
      const created =
        o.createdAt instanceof Date
          ? o.createdAt.toISOString().split("T")[0]
          : "";

      return {
        id: o._id.toString(),
        name: o.name || "Owner",
        email: o.email,
        cnic: o.cnic || "",
        cnicFrontImage: o.cnicFrontImage || "",
        cnicBackImage: o.cnicBackImage || "",
        registeredDate: created,
        groundsCount: groundsByOwner.get(o.uid) || 0,
        totalBookings: bookingsByOwner.get(o.uid) || 0,
        status: "active",
      };
    });

    const totalOwners = resultOwners.length;
    const totalGrounds = resultOwners.reduce(
      (sum, o) => sum + o.groundsCount,
      0
    );
    const totalBookings = resultOwners.reduce(
      (sum, o) => sum + o.totalBookings,
      0
    );

    const summary = {
      totalOwners,
      activeOwners: totalOwners,
      totalGrounds,
      totalBookings,
    };

    return jsonNoStore(
      { owners: resultOwners, summary },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error in admin owners list:", error);
    return jsonNoStore(
      { message: "Failed to load owners", error: error.message },
      { status: 500 }
    );
  }
}

