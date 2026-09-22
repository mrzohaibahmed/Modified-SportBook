import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export { dynamic };

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();

    const grounds = await Ground.find({ isActive: true }).lean();

    if (grounds.length === 0) {
      return jsonNoStore({ grounds: [] }, { status: 200 });
    }

    const groundIds = grounds.map((g) => g._id);
    const ownerIds = Array.from(new Set(grounds.map((g) => g.ownerId)));

    const [owners, bookingAgg] = await Promise.all([
      User.find({ uid: { $in: ownerIds } }).lean(),
      Booking.aggregate([
        { $match: { groundId: { $in: groundIds } } },
        {
          $group: {
            _id: "$groundId",
            bookings: { $sum: 1 },
          },
        },
      ]),
    ]);

    const ownerByUid = new Map(owners.map((o) => [o.uid, o]));
    const bookingsByGround = new Map(
      bookingAgg.map((b) => [b._id.toString(), b.bookings])
    );

    const result = grounds.map((g) => {
      const owner = ownerByUid.get(g.ownerId);
      const created =
        g.createdAt instanceof Date
          ? g.createdAt.toISOString().split("T")[0]
          : "";

      return {
        id: g._id.toString(),
        name: g.name,
        address: g.address,
        owner: owner?.name || "Owner",
        ownerEmail: owner?.email || "",
        courts: g.numberOfCourts ?? 1,
        price: g.pricePerHour,
        verified: true,
        verifiedDate: created,
        images: Array.isArray(g.images) ? g.images : [],
        sports: [g.sportType],
        bookings: bookingsByGround.get(g._id.toString()) || 0,
      };
    });

    return jsonNoStore({ grounds: result }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error loading verified grounds:", error);
    return jsonNoStore(
      { message: "Failed to load verified grounds" },
      { status: 500 }
    );
  }
}

