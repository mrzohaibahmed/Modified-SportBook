import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { getLocalDateString } from "@/lib/booking-datetime";
import { requireOwner, requireOwnership, AuthError } from "@/lib/auth/server-auth";
import { parseBody } from "@/lib/validate";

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
  images: z.array(z.string()).optional().default([]),
  businessRegistrationCertificate: z.string().trim().min(1, "Business Registration Certificate is required."),
  utilityBillCopy: z.string().trim().min(1, "Utility bill copy is required."),
});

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

// ✅ GET - Fetch all grounds or owner-specific grounds
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const ownerId = searchParams.get("ownerId");
    const id = searchParams.get("id");

    if (id) {
      const ground = await Ground.findById(id);
      if (!ground) {
        return jsonNoStore({ message: "Ground not found" }, { status: 404 });
      }
      return jsonNoStore(ground, { status: 200 });
    }

    const query = ownerId ? { ownerId } : {};
    const grounds = await Ground.find(query).lean();

    // The public browse-all listing (no ownerId/id filter) only ever
    // displays one thumbnail per ground -- see
    // components/ground/ground-listing-card.js, which reads images[0].
    // Every photo's full base64 data was previously being sent for every
    // ground on every page load, which is what made this endpoint slow.
    // The owner's own listing (?ownerId=) still returns every photo
    // unchanged, because app/owner-dashboard/page.js reuses this same
    // response to prefill the "edit ground" form -- trimming it there
    // would silently drop an owner's other photos on their next save.
    const payload = ownerId
      ? grounds
      : grounds.map((g) => ({ ...g, images: g.images?.length ? [g.images[0]] : [] }));

    return jsonNoStore(payload, { status: 200 });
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
      { message: "Ground added successfully", ground: newGround },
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

    const existing = await Ground.findById(id);
    if (!existing) {
      return jsonNoStore({ message: "Ground not found" }, { status: 404 });
    }

    // Owners may edit their own ground; admins (e.g. approving a pending
    // ground) may edit any ground.
    await requireOwnership(request, existing.ownerId);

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
    if (Array.isArray(rest.images)) patch.images = rest.images;
    if (typeof rest.businessRegistrationCertificate === "string" && rest.businessRegistrationCertificate) {
      patch.businessRegistrationCertificate = rest.businessRegistrationCertificate;
    }
    if (typeof rest.utilityBillCopy === "string" && rest.utilityBillCopy) {
      patch.utilityBillCopy = rest.utilityBillCopy;
    }
    if (typeof rest.isActive === "boolean") patch.isActive = rest.isActive;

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
        { message: "No valid fields to update", ground: existing },
        { status: 200 }
      );
    }

    const updatedGround = await Ground.findByIdAndUpdate(
      id,
      { $set: patch },
      { new: true, runValidators: true }
    );

    return jsonNoStore(
      { message: "Ground updated successfully", ground: updatedGround },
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
