import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import Reservation from "@/models/Reservation";
import User from "@/models/User";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sportyEmailWrapper, confirmationBodyHtml, ownerNewBookingBodyHtml } from "@/lib/email-templates";
import { formatPKR } from "@/lib/currency";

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
    const { playerId, ownerId, groundId, date, reservationGroupId } = metadata;
    const items = metadata.items ? JSON.parse(metadata.items) : [];
    const meta = metadata.meta ? JSON.parse(metadata.meta) : {};

    if (!playerId || !ownerId || !groundId || !date || !items.length || !reservationGroupId) {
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

    // Ensure the reservation is still valid and held by this player.
    const now = new Date();
    const holds = await Reservation.find({
      reservationGroupId,
      playerId,
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("startTime endTime court")
      .lean();

    // If holds expired during Checkout, we can still finalize the booking:
    // - Payment already succeeded
    // - We still prevent double-booking by checking for conflicts below
    // This avoids users seeing "Payment received but not finalized" due to TTL timing.
    if (holds && holds.length > 0) {
      const holdKey = (h) => `${h.startTime}|${h.endTime}|${Number(h.court)}`;
      const holdSet = new Set(holds.map(holdKey));
      const missing = items.filter(
        (it) => !holdSet.has(`${it.startTime}|${it.endTime}|${Number(it.court)}`)
      );
      if (missing.length > 0) {
        return NextResponse.json(
          { message: "Some paid slots were not reserved. Please contact support with your payment reference." },
          { status: 409 }
        );
      }
    }

    // Extra safety: prevent booking if something booked the slot already (should be impossible with reservations).
    for (const it of items) {
      const conflicting = await Booking.findOne({
        groundId,
        date,
        status: { $in: ["confirmed", "pending"] },
        slots: { $elemMatch: { startTime: it.startTime, endTime: it.endTime, court: it.court } },
      }).lean();
      if (conflicting) {
        return NextResponse.json(
          { message: "One of your slots was booked by another user. Please contact support.", conflict: it },
          { status: 409 }
        );
      }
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

    // Release holds once booking is confirmed.
    await Reservation.deleteMany({ reservationGroupId, playerId, groundId, date });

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

    // Fire-and-forget confirmation emails (do not block response on success)
    if (meta.playerEmail) {
      const bodyHtml = confirmationBodyHtml({
        playerName: meta.playerName || "Player",
        groundName: ground.name,
        bookingDate,
        slotsFormatted: slotsHtml,
        totalPaid: formatPKR(totalPrice),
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
        `Total Paid: ${formatPKR(totalPrice)}`,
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

    const owner = await User.findOne({ uid: ownerId }).select("email name").lean();
    if (owner?.email) {
      const specialRequirement = String(meta.specialRequests || "").trim();
      const ownerBodyHtml = ownerNewBookingBodyHtml({
        ownerName: owner.name || "there",
        playerName: meta.playerName || "A player",
        playerEmail: meta.playerEmail || "",
        specialRequirement,
        groundName: ground.name,
        bookingDate,
        slotsFormatted: slotsHtml,
        totalPaid: formatPKR(totalPrice),
        navigationUrl,
      });
      const ownerHtml = sportyEmailWrapper({
        title: "New Booking on Your Ground",
        bodyHtml: ownerBodyHtml,
        type: "confirmation",
        showHeroImage: true,
      });
      const ownerTextLines = [
        `Hi ${owner.name || "there"},`,
        "",
        `${meta.playerName || "A player"} has a new confirmed booking at ${ground.name}.`,
        "",
      ];
      if (meta.playerEmail) {
        ownerTextLines.push(`Player email: ${meta.playerEmail}`, "");
      }
      if (specialRequirement) {
        ownerTextLines.push(`Special requirement: ${specialRequirement}`, "");
      }
      ownerTextLines.push(
        `Date: ${bookingDate}`,
        "Slots:",
        slotSummary,
        "",
        `Total paid: ${formatPKR(totalPrice)}`,
        "",
        "You can manage this booking from your owner dashboard."
      );
      sendBookingConfirmationEmail({
        to: owner.email,
        subject: `New SportsBook booking: ${ground.name} — ${bookingDate}`,
        text: ownerTextLines.join("\n"),
        html: ownerHtml,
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

