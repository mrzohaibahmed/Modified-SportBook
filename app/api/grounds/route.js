import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { getLocalDateString } from "@/lib/booking-datetime";
import { requireOwner, requireOwnership, getOptionalUser, AuthError } from "@/lib/auth/server-auth";
import { parseBody } from "@/lib/validate";
import { isDataUrl, isOwnGroundDocumentPath } from "@/lib/file-utils";
import { withViewableUrls, GROUND_DOCUMENT_FIELDS } from "@/lib/private-files";

export { dynamic };

const createGroundSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim().max(2000).optional().default(""),
  address: z.string().trim().min(1, "Address is required"),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  pricePerHour: z.coerce.number().positive("Price per hour must be greater than 0"),
  numberOfCourts: z.coerce.number().int().positive().optional().default(1),
  sportType: z.string().trim().min(1, "Sport type is required"),
  images: z.array(z.string()).max(10, "At most 10 photos").optional().default([]),
  businessRegistrationCertificate: z.string().trim().min(1, "Business Registration Certificate is required."),
  utilityBillCopy: z.string().trim().min(1, "Utility bill copy is required."),
});

const MAX_IMAGES = 10;
// Legacy grounds stored photos/documents inline as base64 data URLs.
const MAX_LEGACY_INLINE_CHARS = 3_000_000;

// Ground photos: Firebase Storage download URLs (uploaded from the browser),
// app-relative placeholders, other https URLs, or legacy inline images.
function isAcceptableImage(value) {
  if (typeof value !== "string" || !value) return false;
  if (isDataUrl(value)) return value.startsWith("data:image/") && value.length <= MAX_LEGACY_INLINE_CHARS;
  if (value.startsWith("/")) return value.length <= 512;
  return value.startsWith("https://") && value.length <= 2048;
}

// Verification documents: a private storage path in the OWNER's own folder
// (see storage.rules), or a legacy inline image/PDF. Anything else -- e.g.
// the short-lived signed URL the edit form received for display -- is not a
// new upload and is ignored on update.
function isAcceptableDocument(value, ownerId) {
  if (typeof value !== "string" || !value) return false;
  if (isOwnGroundDocumentPath(value, ownerId)) return true;
  return (
    isDataUrl(value) &&
    (value.startsWith("data:image/") || value.startsWith("data:application/pdf")) &&
    value.length <= MAX_LEGACY_INLINE_CHARS
  );
}

const withDocUrls = (ground) => withViewableUrls(ground, GROUND_DOCUMENT_FIELDS);

const LAHORE_LAT_MIN = 31.15;
const LAHORE_LAT_MAX = 31.75;
const LAHORE_LNG_MIN = 74.10;
const LAHORE_LNG_MAX = 74.60;

function isLahoreAddress(address = "", latitude, longitude) {
  const textMatch = /lahore/i.test(String(address));
  const lat = Number(latitude);
  const lng = Number(longitude);
  const coordsMatch =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= LAHORE_LAT_MIN &&
    lat <= LAHORE_LAT_MAX &&
    lng >= LAHORE_LNG_MIN &&
    lng <= LAHORE_LNG_MAX;
  return textMatch || coordsMatch;
}

// Verification documents are only ever shown to the ground's own owner and
// to admins -- never in public listings or public ground pages.
const PRIVATE_DOC_PROJECTION = { businessRegistrationCertificate: 0, utilityBillCopy: 0 };

function withoutPrivateDocs(ground) {
  const { businessRegistrationCertificate, utilityBillCopy, ...rest } = ground;
  return rest;
}

// ✅ GET - Fetch all grounds or owner-specific grounds
//
// Visibility rules:
//   - anonymous / other users: only approved (isActive) grounds, without
//     verification documents
//   - the ground's own owner and admins: every ground (including pending
//     ones) with documents, so the owner dashboard can prefill its edit form
export async function GET(request) {
  try {
    const [viewer] = await Promise.all([getOptionalUser(request), connectToDatabase()]);
    const isAdmin = viewer?.mongoUser?.role === "admin";

    const { searchParams } = new URL(request.url);
    const ownerId = searchParams.get("ownerId");
    const id = searchParams.get("id");

    if (id) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return jsonNoStore({ message: "Ground not found" }, { status: 404 });
      }
      const ground = await Ground.findById(id).lean();
      const canSeePrivate = !!ground && (isAdmin || viewer?.uid === ground.ownerId);
      if (!ground || (!ground.isActive && !canSeePrivate)) {
        return jsonNoStore({ message: "Ground not found" }, { status: 404 });
      }
      return jsonNoStore(canSeePrivate ? await withDocUrls(ground) : withoutPrivateDocs(ground), { status: 200 });
    }

    if (ownerId) {
      const canSeePrivate = isAdmin || viewer?.uid === ownerId;
      // The owner's own listing returns every photo and document unchanged,
      // because app/owner-dashboard/page.js reuses this response to prefill
      // the "edit ground" form -- trimming it there would silently drop an
      // owner's other photos on their next save.
      const grounds = canSeePrivate
        ? await Promise.all((await Ground.find({ ownerId }).lean()).map(withDocUrls))
        : await Ground.find({ ownerId, isActive: true }, PRIVATE_DOC_PROJECTION).lean();
      return jsonNoStore(grounds, { status: 200 });
    }

    // The public browse-all listing only ever displays one thumbnail per
    // ground (components/ground/ground-listing-card.js reads images[0]), so
    // only the first photo is read from the database at all.
    const grounds = await Ground.find(
      { isActive: true },
      { ...PRIVATE_DOC_PROJECTION, images: { $slice: 1 } }
    ).lean();

    return jsonNoStore(grounds, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching grounds:", error);
    return jsonNoStore(
      { message: "Failed to fetch grounds" },
      { status: 500 }
    );
  }
}

// ✅ POST - Add a new ground
export async function POST(request) {
  try {
    const { uid: ownerId } = await requireOwner(request);
    await connectToDatabase();

    const body = await request.json();
    const parsed = parseBody(createGroundSchema, body);
    if (!parsed.ok) return parsed.response;
    const {
      name,
      description,
      address,
      latitude,
      longitude,
      pricePerHour,
      numberOfCourts,
      sportType,
      images,
      businessRegistrationCertificate,
      utilityBillCopy,
    } = parsed.data;

    if (!isLahoreAddress(address, latitude, longitude)) {
      return jsonNoStore(
        { message: "Only Lahore addresses are allowed." },
        { status: 400 }
      );
    }
    if (!images.every(isAcceptableImage)) {
      return jsonNoStore({ message: "One of the photos is invalid. Please upload it again." }, { status: 400 });
    }
    if (
      !isAcceptableDocument(businessRegistrationCertificate, ownerId) ||
      !isAcceptableDocument(utilityBillCopy, ownerId)
    ) {
      return jsonNoStore(
        { message: "Please upload the verification documents again." },
        { status: 400 }
      );
    }

    const newGround = await Ground.create({
      ownerId,
      name,
      description,
      address,
      latitude,
      longitude,
      pricePerHour,
      numberOfCourts,
      sportType,
      images,
      businessRegistrationCertificate,
      utilityBillCopy,
      // New grounds must be approved by admin before going live
      isActive: false,
    });

    return jsonNoStore(
      { message: "Ground added successfully", ground: await withDocUrls(newGround) },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error adding ground:", error);
    return jsonNoStore(
      { message: "Server error" },
      { status: 500 }
    );
  }
}

// ✅ PUT - Update an existing ground
export async function PUT(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    // ownerId is accepted from the body only as a legacy no-op -- the real
    // owner check below is against the ground's own stored ownerId and the
    // caller's verified identity, never a client-supplied value.
    const { id, ownerId: _ignoredOwnerId, ...rest } = body;

    if (!id) {
      return jsonNoStore(
        { message: "Ground ID is required" },
        { status: 400 }
      );
    }
    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      return jsonNoStore({ message: "Invalid ground ID" }, { status: 400 });
    }

    const existing = await Ground.findById(id);
    if (!existing) {
      return jsonNoStore({ message: "Ground not found" }, { status: 404 });
    }

    // Owners may edit their own ground; admins (e.g. approving a pending
    // ground) may edit any ground.
    const authed = await requireOwnership(request, existing.ownerId);
    const isAdmin = authed.mongoUser.role === "admin";

    const patch = {};
    const assignIfValid = (key, val, predicate) => {
      if (val === undefined) return;
      if (predicate(val)) patch[key] = val;
    };

    assignIfValid("name", rest.name, (v) => typeof v === "string" && v.trim().length > 0);
    if (rest.description !== undefined) patch.description = rest.description;
    assignIfValid("address", rest.address, (v) => typeof v === "string" && v.trim().length > 0);
    if (typeof rest.latitude === "number" && Number.isFinite(rest.latitude)) patch.latitude = rest.latitude;
    if (typeof rest.longitude === "number" && Number.isFinite(rest.longitude)) patch.longitude = rest.longitude;
    if (typeof rest.pricePerHour === "number" && Number.isFinite(rest.pricePerHour) && rest.pricePerHour > 0) {
      patch.pricePerHour = rest.pricePerHour;
    }
    const nCourts = Number(rest.numberOfCourts);
    if (rest.numberOfCourts !== undefined && Number.isFinite(nCourts) && nCourts >= 1) {
      patch.numberOfCourts = Math.floor(nCourts);
    }
    assignIfValid("sportType", rest.sportType, (v) => typeof v === "string" && v.trim().length > 0);
    if (Array.isArray(rest.images)) {
      if (rest.images.length > MAX_IMAGES || !rest.images.every(isAcceptableImage)) {
        return jsonNoStore({ message: "One of the photos is invalid. Please upload it again." }, { status: 400 });
      }
      patch.images = rest.images;
    }
    for (const field of GROUND_DOCUMENT_FIELDS) {
      if (isAcceptableDocument(rest[field], existing.ownerId)) patch[field] = rest[field];
    }
    // Approval (isActive) is an admin decision. Owners sending isActive is
    // ignored -- otherwise an owner could publish an unverified ground
    // themselves and skip document review entirely.
    if (isAdmin && typeof rest.isActive === "boolean") patch.isActive = rest.isActive;

    const nextAddress = patch.address ?? existing.address;
    const nextLatitude = patch.latitude ?? existing.latitude;
    const nextLongitude = patch.longitude ?? existing.longitude;
    if (!isLahoreAddress(nextAddress, nextLatitude, nextLongitude)) {
      return jsonNoStore(
        { message: "Only Lahore addresses are allowed." },
        { status: 400 }
      );
    }

    if (Object.keys(patch).length === 0) {
      return jsonNoStore(
        { message: "No valid fields to update", ground: await withDocUrls(existing) },
        { status: 200 }
      );
    }

    // Changing what an admin verified (location or documents) on an
    // approved ground sends it back for review, so an owner can't get
    // approved and then swap in a different address or paperwork.
    const REVIEWED_FIELDS = ["address", "latitude", "longitude", ...GROUND_DOCUMENT_FIELDS];
    const changesReviewedFields = REVIEWED_FIELDS.some(
      (field) => field in patch && String(patch[field]) !== String(existing[field] ?? "")
    );
    const needsReReview = !isAdmin && existing.isActive && changesReviewedFields;
    if (needsReReview) patch.isActive = false;

    const updatedGround = await Ground.findByIdAndUpdate(
      id,
      { $set: patch },
      { new: true, runValidators: true }
    );

    return jsonNoStore(
      {
        message: needsReReview
          ? "Ground updated. Because the address or documents changed, it is hidden until an admin re-approves it."
          : "Ground updated successfully",
        needsReReview,
        ground: await withDocUrls(updatedGround),
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error updating ground:", error);
    return jsonNoStore(
      { message: "Server error" },
      { status: 500 }
    );
  }
}

// ✅ DELETE - Delete a ground by ID (via query param)
export async function DELETE(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    
    console.log("🔍 DELETE request received with ID:", id); // Debug log

    if (!id) {
      console.log("❌ No ID provided in DELETE request");
      return jsonNoStore(
        { message: "Ground ID is required" },
        { status: 400 }
      );
    }

    console.log("🔄 Attempting to delete ground with ID:", id);

    let groundObjectId;
    try {
      groundObjectId = new mongoose.Types.ObjectId(id);
    } catch {
      return jsonNoStore({ message: "Invalid ground ID" }, { status: 400 });
    }

    const existingGround = await Ground.findById(groundObjectId);
    if (!existingGround) {
      return jsonNoStore({ message: "Ground not found" }, { status: 404 });
    }

    // Owners may delete their own ground; admins (e.g. rejecting a pending
    // ground) may delete any ground.
    await requireOwnership(request, existingGround.ownerId);

    const todayStr = getLocalDateString();
    const blockingBookingCount = await Booking.countDocuments({
      groundId: groundObjectId,
      $or: [
        { status: "pending" },
        { status: "confirmed", date: { $gte: todayStr } },
      ],
    });
    if (blockingBookingCount > 0) {
      return jsonNoStore(
        { message: "Cannot delete ground with upcoming or pending bookings" },
        { status: 400 }
      );
    }

    const deletedGround = await Ground.findByIdAndDelete(groundObjectId);

    if (!deletedGround) {
      return jsonNoStore({ message: "Ground not found" }, { status: 404 });
    }

    console.log("✅ Ground deleted successfully:", deletedGround._id);
    return jsonNoStore(
      { message: "Ground deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonNoStore({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error deleting ground:", error);
    return jsonNoStore(
      { message: "Server error" },
      { status: 500 }
    );
  }
}
