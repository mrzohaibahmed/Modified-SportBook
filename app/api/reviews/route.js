import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Review from "@/models/Review";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import User from "@/models/User";

// GET /api/reviews?groundId=... | ?playerId=... | ?bookingId=...
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const playerId = searchParams.get("playerId");
    const bookingId = searchParams.get("bookingId");

    const query = {};
    if (groundId) query.groundId = groundId;
    if (playerId) query.playerId = playerId;
    if (bookingId) query.bookingId = bookingId;

    const reviews = await Review.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json(reviews, { status: 200 });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { message: "Failed to fetch reviews", error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/reviews - Create a review (one per booking, non-editable)
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { groundId, bookingId, playerId, rating, comment } = body;

    if (!groundId || !bookingId || !playerId || typeof rating !== "number") {
      return NextResponse.json(
        { message: "Missing required fields: groundId, bookingId, playerId, rating" },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json({ message: "Rating must be between 1 and 5" }, { status: 400 });
    }

    // Check if review already exists for this booking (no edits allowed)
    const existing = await Review.findOne({ bookingId }).lean();
    if (existing) {
      return NextResponse.json(
        { message: "You have already reviewed this booking. Reviews cannot be edited." },
        { status: 409 }
      );
    }

    const booking = await Booking.findById(bookingId).lean();
    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    if (booking.playerId !== playerId) {
      return NextResponse.json({ message: "You can only review your own bookings" }, { status: 403 });
    }

    if (booking.status !== "completed" && booking.status !== "confirmed") {
      return NextResponse.json(
        { message: "You can only review completed or past bookings" },
        { status: 400 }
      );
    }

    if (String(booking.groundId) !== String(groundId)) {
      return NextResponse.json({ message: "Ground does not match booking" }, { status: 400 });
    }

    // Check that booking end time is in the past
    const slots = booking.slots || [];
    const lastSlot = slots[slots.length - 1];
    if (!lastSlot) {
      return NextResponse.json({ message: "Invalid booking" }, { status: 400 });
    }
    const endDateTime = new Date(`${booking.date}T${lastSlot.endTime}`);
    if (endDateTime > new Date()) {
      return NextResponse.json(
        { message: "You can only leave a review after your booking time has ended" },
        { status: 400 }
      );
    }

    const user = await User.findOne({ uid: playerId }).lean();
    const playerName = user?.name || "Anonymous";

    // Auto-mark booking as completed if end time has passed
    if (booking.status === "confirmed") {
      await Booking.findByIdAndUpdate(bookingId, { status: "completed" });
    }

    const review = await Review.create({
      groundId,
      bookingId,
      playerId,
      playerName,
      rating,
      comment: comment || "",
    });

    // Update ground's average rating and review count
    const groundReviews = await Review.find({ groundId }).lean();
    const totalRating = groundReviews.reduce((sum, r) => sum + r.rating, 0);
    const avgRating = totalRating / groundReviews.length;
    await Ground.findByIdAndUpdate(groundId, {
      rating: Math.round(avgRating * 10) / 10, // 1 decimal
    });

    return NextResponse.json(
      { message: "Review submitted successfully", review },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating review:", error);
    return NextResponse.json(
      { message: "Failed to submit review", error: error.message },
      { status: 500 }
    );
  }
}
