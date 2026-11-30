import { NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import Review from "@/models/Review";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { requireUser, AuthError } from "@/lib/auth/server-auth";
import { parseBody, objectIdSchema } from "@/lib/validate";
import { zonedDateTimeToDate } from "@/lib/booking-datetime";

const reviewSchema = z.object({
  groundId: objectIdSchema,
  bookingId: objectIdSchema,
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
});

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
      { message: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

// POST /api/reviews - Create a review (one per booking, non-editable)
export async function POST(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    await connectToDatabase();

    const body = await request.json();
    const parsed = parseBody(reviewSchema, body);
    if (!parsed.ok) return parsed.response;
    const { groundId, bookingId, rating, comment } = parsed.data;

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

    // Check that booking end time (latest slot end, Lahore time) is in the past
    const slots = booking.slots || [];
    if (slots.length === 0) {
      return NextResponse.json({ message: "Invalid booking" }, { status: 400 });
    }
    const latestEndTime = slots
      .map((s) => String(s.endTime || ""))
      .reduce((latest, t) => (t > latest ? t : latest), "00:00");
    const endDateTime = zonedDateTimeToDate(booking.date, latestEndTime);
    if (!endDateTime || endDateTime > new Date()) {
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
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("Error creating review:", error);
    return NextResponse.json(
      { message: "Failed to submit review" },
      { status: 500 }
    );
  }
}
