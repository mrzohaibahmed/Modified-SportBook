import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import TimeBlock from "@/models/TimeBlock";
import User from "@/models/User";

// GET /api/bookings
// Query params supported: playerId, ownerId, groundId
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get("playerId");
    const ownerId = searchParams.get("ownerId");
    const groundId = searchParams.get("groundId");

    const query = {};
    if (playerId) query.playerId = playerId;
    if (ownerId) query.ownerId = ownerId;
    if (groundId) query.groundId = groundId;

    const bookings = await Booking.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json(bookings, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching bookings:", error);
    return NextResponse.json(
      { message: "Failed to fetch bookings", error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/bookings
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
      playerId,
      ownerId,
      groundId,
      groundName,
      groundImage,
      date,
      startTime,
      endTime,
      court,
      totalPrice,
    } = body;

    if (!playerId || !ownerId || !groundId || !date || !startTime || !endTime || !court || !totalPrice) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }

    // Verify user exists and has role "player" (not "owner")
    const user = await User.findOne({ uid: playerId }).lean();
    if (!user) {
      return NextResponse.json({ message: "User not found. Please log in to make a booking." }, { status: 401 });
    }
    if (user.role !== "player") {
      return NextResponse.json({ 
        message: "Only player accounts can create bookings. Ground owners cannot make bookings." 
      }, { status: 403 });
    }

    // Optional: ensure ground exists
    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Check for existing bookings in slots array
    const existingBooking = await Booking.findOne({ 
      groundId, 
      date, 
      "slots": { $elemMatch: { startTime, court } },
      status: { $in: ["confirmed", "pending"] } // Only check active bookings
    });
    if (existingBooking) {
      return NextResponse.json({ message: "Selected slot is already booked" }, { status: 409 });
    }

    // Check for time blocks (owner-blocked slots)
    const timeBlock = await TimeBlock.findOne({
      groundId,
      date,
      startTime,
      court,
      isActive: true
    });
    if (timeBlock) {
      return NextResponse.json({ 
        message: "Selected slot is blocked by owner", 
        reason: timeBlock.reason 
      }, { status: 409 });
    }

    const booking = await Booking.create({
      playerId,
      ownerId,
      groundId,
      groundName: groundName || ground.name,
      groundImage: groundImage || ground.images?.[0],
      date,
      slots: [{ startTime, endTime, court }],
      totalPrice,
      status: "confirmed",
    });

    return NextResponse.json({ message: "Booking created", booking }, { status: 201 });
  } catch (error) {
    console.error("❌ Error creating booking:", error);
    return NextResponse.json(
      { message: "Failed to create booking", error: error.message },
      { status: 500 }
    );
  }
}

// PUT /api/bookings
export async function PUT(request) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const { id, ...update } = body;
    if (!id) return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });

    const updated = await Booking.findByIdAndUpdate(id, update, { new: true });
    if (!updated) return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    return NextResponse.json({ message: "Booking updated", booking: updated }, { status: 200 });
  } catch (error) {
    console.error("❌ Error updating booking:", error);
    return NextResponse.json(
      { message: "Failed to update booking", error: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/bookings?id=...
export async function DELETE(request) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });

    const deleted = await Booking.findByIdAndDelete(id);
    if (!deleted) return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    return NextResponse.json({ message: "Booking deleted" }, { status: 200 });
  } catch (error) {
    console.error("❌ Error deleting booking:", error);
    return NextResponse.json(
      { message: "Failed to delete booking", error: error.message },
      { status: 500 }
    );
  }
}

