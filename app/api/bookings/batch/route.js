import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { getLocalDateString, isValidBookableYMD } from "@/lib/booking-datetime";

// POST /api/bookings/batch - Create multiple bookings atomically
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
      items, // Array of { startTime, endTime, court, pricePerHour }
      totalPrice,
      meta, // Additional metadata like playerName, playerEmail, etc.
    } = body;

    if (!playerId || !ownerId || !groundId || !date || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    const todayStr = getLocalDateString();
    if (!isValidBookableYMD(date, todayStr)) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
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

    // Verify ground exists
    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Check if any selected slots are already booked or blocked
    const conflictingItems = [];
    const createdBookings = [];

    // Process each item
    for (const item of items) {
      const { startTime, endTime, court } = item;

      // Check for existing bookings
      const existingBooking = await Booking.findOne({
        groundId,
        date,
        startTime,
        court,
        status: { $in: ["confirmed", "pending"] },
      });

      if (existingBooking) {
        conflictingItems.push({
          court,
          time: `${startTime} - ${endTime}`,
          reason: "Already booked",
        });
        continue;
      }

      // Check for time blocks
      const timeBlock = await TimeBlock.findOne({
        groundId,
        date,
        startTime,
        court,
        isActive: true,
      });

      if (timeBlock) {
        conflictingItems.push({
          court,
          time: `${startTime} - ${endTime}`,
          reason: `Blocked: ${timeBlock.reason}`,
        });
        continue;
      }

      createdBookings.push({
        startTime,
        endTime,
        court,
      });
    }

    // Create a single booking with multiple slots
    if (createdBookings.length > 0) {
      const booking = await Booking.create({
        playerId,
        ownerId,
        groundId,
        groundName: groundName || ground.name,
        groundImage: groundImage || ground.images?.[0],
        date,
        slots: createdBookings, // Array of all slots
        status: "confirmed",
        totalPrice,
      });

      return NextResponse.json(
        {
          message: "Booking created successfully",
          booking,
          bookingId: booking._id,
          totalPrice,
          slotCount: createdBookings.length,
        },
        { status: 201 }
      );
    }

    // If some items had conflicts, rollback all created bookings
    if (conflictingItems.length > 0) {
      // Delete any bookings we just created
      for (const booking of createdBookings) {
        await Booking.findByIdAndDelete(booking._id);
      }

      return NextResponse.json(
        {
          message: "Some selected slots are no longer available",
          conflicts: conflictingItems,
        },
        { status: 409 }
      );
    }

    // Return error if no bookings were created
    return NextResponse.json(
      {
        message: "No bookings were created",
        conflicts: conflictingItems,
      },
      { status: 500 }
    );
  } catch (error) {
    console.error("❌ Error creating batch bookings:", error);
    return NextResponse.json(
      { message: "Failed to create bookings", error: error.message },
      { status: 500 }
    );
  }
}
