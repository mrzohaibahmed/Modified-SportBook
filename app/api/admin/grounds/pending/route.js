import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { withViewableUrls, GROUND_DOCUMENT_FIELDS } from "@/lib/private-files";

export { dynamic };

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();

    // Private verification documents become 15-minute signed URLs (admin only).
    const grounds = await Promise.all(
      (await Ground.find({ isActive: false }).lean()).map((g) => withViewableUrls(g, GROUND_DOCUMENT_FIELDS))
    );

    if (grounds.length === 0) {
      return jsonNoStore({ grounds: [] }, { status: 200 });
    }

    const ownerIds = Array.from(new Set(grounds.map((g) => g.ownerId)));
    const owners = await User.find({ uid: { $in: ownerIds } }).lean();
    const ownerByUid = new Map(owners.map((o) => [o.uid, o]));

    const result = grounds.map((g) => {
      const owner = ownerByUid.get(g.ownerId);
      const created =
        g.createdAt instanceof Date
          ? g.createdAt.toISOString().split("T")[0]
          : "";

      return {
        id: g._id.toString(),
        name: g.name,
        owner: owner?.name || "Owner",
        ownerEmail: owner?.email || "",
        location: g.address,
        sportType: g.sportType,
        courts: g.numberOfCourts ?? 1,
        pricePerHour: g.pricePerHour,
        submittedDate: created,
        images: Array.isArray(g.images) ? g.images : [],
        businessRegistrationCertificate: g.businessRegistrationCertificate || "",
        utilityBillCopy: g.utilityBillCopy || "",
      };
    });

    return jsonNoStore({ grounds: result }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error loading pending grounds:", error);
    return jsonNoStore(
      { message: "Failed to load pending grounds" },
      { status: 500 }
    );
  }
}

