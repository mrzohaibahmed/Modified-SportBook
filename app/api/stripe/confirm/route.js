import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sportyEmailWrapper, confirmationBodyHtml } from "@/lib/email-templates";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// POST /api/stripe/confirm
// Body: { sessionId: string }
export async function POST(request) {
  try {
    if (!stripe) {
      return NextResponse.json(
        { message: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local" },
        { status: 500 }
      );
    }

    const { sessionId } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ message: "sessionId is required" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    if (session.payment_status !== "paid") {
      return NextResponse.json(
        { message: "Payment not completed", status: session.payment_status },
        { status: 400 }
      );
    }

    const paymentIntent = session.payment_intent;
    const paymentIntentId = paymentIntent?.id;

    const metadata = paymentIntent?.metadata || session.metadata || {};
    const { playerId, ownerId, groundId, date } = metadata;
    const items = metadata.items ? JSON.parse(metadata.items) : [];
    const meta = metadata.meta ? JSON.parse(metadata.meta) : {};

    if (!playerId || !ownerId || !groundId || !date || !items.length) {
      return NextResponse.json(
        { message: "Missing booking metadata on payment intent" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Remove legacy index that causes E11000 when creating bookings with slots array
    // (old schema had top-level startTime/court; current schema uses slots[].startTime/court)
    try {
      await Booking.collection.dropIndex("groundId_1_date_1_startTime_1_court_1");
    } catch (e) {
      if (e.code !== 27) console.warn("Drop old booking index (ok if missing):", e.message);
    }

    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Calculate total price again (server-side)
    let totalPrice = 0;
    for (const item of items) {
      const start = new Date(`2000-01-01T${item.startTime}:00`);
      const end = new Date(`2000-01-01T${item.endTime}:00`);
      const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      totalPrice += hours * item.pricePerHour;
    }

    // Strong idempotency: ensure we never create more than one booking per payment intent
    if (!paymentIntentId) {
      console.warn("⚠️ PaymentIntent ID missing on session; proceeding without paymentIntentId-based idempotency.");
    } else {
      const existingByPi = await Booking.findOne({ paymentIntentId }).lean();
      if (existingByPi) {
        return NextResponse.json({ booking: existingByPi, alreadyExisted: true }, { status: 200 });
      }
    }

    let booking;
    try {
      booking = await Booking.create({
        playerId,
        ownerId,
        groundId,
        groundName: ground.name,
        groundImage: ground.images?.[0],
        groundLatitude: typeof ground.latitude === "number" ? ground.latitude : undefined,
        groundLongitude: typeof ground.longitude === "number" ? ground.longitude : undefined,
        date,
        slots: items.map((item) => ({
          startTime: item.startTime,
          endTime: item.endTime,
          court: item.court,
        })),
        totalPrice,
        status: "confirmed",
        paymentIntentId: paymentIntentId || undefined,
      });
    } catch (createError) {
      // E11000 on paymentIntentId = booking already created (e.g. double submit or refresh)
      const isDupKey =
        createError.code === 11000 &&
        (createError.keyPattern?.paymentIntentId || createError.keyValue?.paymentIntentId);
      if (isDupKey && paymentIntentId) {
        const existing = await Booking.findOne({ paymentIntentId }).lean();
        if (existing) {
          return NextResponse.json({ booking: existing, alreadyExisted: true }, { status: 200 });
        }
      }
      throw createError;
    }

    // Fire-and-forget confirmation email (do not block response on success)
    if (meta.playerEmail) {
      const bookingDate = new Date(date).toLocaleDateString();
      const slotSummary = items
        .map((item) => `Court ${item.court}: ${item.startTime} - ${item.endTime}`)
        .join("\n");
      const slotsHtml = items
        .map((item) => `Court ${item.court}: ${item.startTime} – ${item.endTime}`)
        .join("<br/>");

      const navigationUrl =
        typeof ground.latitude === "number" && typeof ground.longitude === "number"
          ? `https://www.google.com/maps/dir/?api=1&destination=${ground.latitude},${ground.longitude}`
          : null;

      const bodyHtml = confirmationBodyHtml({
        playerName: meta.playerName || "Player",
        groundName: ground.name,
        bookingDate,
        slotsFormatted: slotsHtml,
        totalPaid: totalPrice.toFixed(2),
        navigationUrl,
      });
      const html = sportyEmailWrapper({
        title: "Booking Confirmed",
        bodyHtml,
        type: "confirmation",
        showHeroImage: true,
      });

      const text = [
        `Hi ${meta.playerName || "Player"},`,
        "",
        `Your booking for ${ground.name} has been confirmed.`,
        "",
        `Date: ${bookingDate}`,
        `Slots:`,
        slotSummary,
        "",
        `Total Paid: $${totalPrice.toFixed(2)}`,
        "",
        "Thank you for using SportsBook!",
      ].join("\n");

      sendBookingConfirmationEmail({
        to: meta.playerEmail,
        subject: "Your SportsBook Booking is Confirmed",
        text,
        html,
      });
    }

    const payload = booking.toObject ? booking.toObject() : booking;
    return NextResponse.json({ booking: payload }, { status: 201 });
  } catch (error) {
    console.error("❌ Error confirming Stripe payment / creating booking:", error);
    return NextResponse.json(
      { message: "Failed to confirm payment", error: error.message },
      { status: 500 }
    );
  }
}

