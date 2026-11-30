import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { withViewableUrls, CNIC_IMAGE_FIELDS } from "@/lib/private-files";

export { dynamic };

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();

    // Private CNIC photos become 15-minute signed URLs (admin only).
    const owners = await Promise.all(
      (await User.find({ role: "owner" }).lean()).map((o) => withViewableUrls(o, CNIC_IMAGE_FIELDS))
    );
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
        status: o.suspended ? "suspended" : "active",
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
      activeOwners: resultOwners.filter((o) => o.status === "active").length,
      totalGrounds,
      totalBookings,
    };

    return jsonNoStore(
      { owners: resultOwners, summary },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error in admin owners list:", error);
    return jsonNoStore(
      { message: "Failed to load owners" },
      { status: 500 }
    );
  }
}

