import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { dynamic, jsonNoStore } from "@/lib/api-no-store";
import { getLocalDateString } from "@/lib/booking-datetime";

export { dynamic };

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
    const grounds = await Ground.find(query);

    return jsonNoStore(grounds, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching grounds:", error);
    return jsonNoStore(
      { message: "Failed to fetch grounds", error: error.message },
      { status: 500 }
    );
  }
}

// ✅ POST - Add a new ground
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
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
    } = body;

    if (!ownerId || !name || !address || !pricePerHour || !sportType) {
      return jsonNoStore(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    if (!businessRegistrationCertificate || !utilityBillCopy) {
      return jsonNoStore(
        {
          message:
            "Business Registration Certificate and utility bill copy are required.",
        },
        { status: 400 }
      );
    }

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
    console.error("❌ Error adding ground:", error);
    return jsonNoStore(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// ✅ PUT - Update an existing ground
export async function PUT(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { id, ownerId: bodyOwnerId, ...rest } = body;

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

    if (bodyOwnerId && bodyOwnerId !== existing.ownerId) {
      return jsonNoStore(
        { message: "Unauthorized: cannot update another owner's ground" },
        { status: 403 }
      );
    }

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
    console.error("❌ Error updating ground:", error);
    return jsonNoStore(
      { message: "Server error", error: error.message },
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
    console.error("❌ Error deleting ground:", error);
    return jsonNoStore(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}
