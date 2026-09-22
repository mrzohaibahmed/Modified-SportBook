// lib/booking/finalize-checkout.js
//
// Turns a paid Stripe Checkout Session into a confirmed Booking. Shared by
// two callers:
//   - app/api/stripe/confirm/route.js  (fast path: the browser calls this
//     right after Stripe redirects back, so the player sees confirmation
//     immediately)
//   - app/api/stripe/webhook/route.js  (authoritative fallback: Stripe
//     calls this server-to-server, so a booking still gets created even if
//     the browser never completes the redirect/confirm round-trip)
//
// Both callers must produce identical results for the same session, so all
// the idempotency-critical logic (the paymentIntentId dedupe, the conflict
// checks, the Reservation cleanup) lives here once instead of being
// duplicated and risking drift between the two entry points.
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import Reservation from "@/models/Reservation";
import User from "@/models/User";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sportyEmailWrapper, confirmationBodyHtml, ownerNewBookingBodyHtml } from "@/lib/email-templates";
import { formatPKR } from "@/lib/currency";

function extractPaymentIntentId(session) {
  const pi = session.payment_intent;
  return typeof pi === "string" ? pi : pi?.id;
}

function extractMetadata(session) {
  const pi = session.payment_intent;
  return (typeof pi === "object" && pi?.metadata) || session.metadata || {};
}

/**
 * @param {import('stripe').Stripe.Checkout.Session} session
 * @returns {Promise<{ok: true, booking: object, alreadyExisted?: boolean} | {ok: false, code: string, message: string}>}
 */
export async function finalizeCheckoutSession(session) {
  if (session.payment_status !== "paid") {
    return { ok: false, code: "not_paid", message: `Payment not completed (${session.payment_status})` };
  }

  const paymentIntentId = extractPaymentIntentId(session);
  const metadata = extractMetadata(session);
  const { playerId, ownerId, groundId, date, reservationGroupId } = metadata;
  const items = metadata.items ? JSON.parse(metadata.items) : [];
  const meta = metadata.meta ? JSON.parse(metadata.meta) : {};

  if (!playerId || !ownerId || !groundId || !date || !items.length || !reservationGroupId) {
    return { ok: false, code: "invalid_metadata", message: "Missing booking metadata on payment intent" };
  }

  await connectToDatabase();

  // Remove legacy index that causes E11000 when creating bookings with slots array
  // (old schema had top-level startTime/court; current schema uses slots[].startTime/court).
  // Cheap and idempotent, so it's safe to attempt on every call.
  try {
    await Booking.collection.dropIndex("groundId_1_date_1_startTime_1_court_1");
  } catch (e) {
    if (e.code !== 27) console.warn("Drop old booking index (ok if missing):", e.message);
  }

  // Strong idempotency: check before doing any other work, so a redelivered
  // webhook or a retried client confirm both short-circuit immediately.
  if (paymentIntentId) {
    const existingByPi = await Booking.findOne({ paymentIntentId }).lean();
    if (existingByPi) {
      return { ok: true, booking: existingByPi, alreadyExisted: true };
    }
  }

  const ground = await Ground.findById(groundId).lean();
  if (!ground) {
    return { ok: false, code: "ground_not_found", message: "Ground not found" };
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
      return {
        ok: false,
        code: "paid_slots_not_reserved",
        message: "Some paid slots were not reserved. Please contact support with your payment reference.",
      };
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
      return {
        ok: false,
        code: "slot_conflict",
        message: "One of your slots was booked by another user. Please contact support.",
      };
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
    // E11000 on paymentIntentId = booking already created (e.g. double submit,
    // refresh, or a webhook delivery racing the client's own confirm call).
    const isDupKey =
      createError.code === 11000 &&
      (createError.keyPattern?.paymentIntentId || createError.keyValue?.paymentIntentId);
    if (isDupKey && paymentIntentId) {
      const existing = await Booking.findOne({ paymentIntentId }).lean();
      if (existing) {
        return { ok: true, booking: existing, alreadyExisted: true };
      }
    }
    throw createError;
  }

  // Release holds once booking is confirmed.
  await Reservation.deleteMany({ reservationGroupId, playerId, groundId, date });

  sendConfirmationEmails({ ground, ownerId, date, items, meta, totalPrice }).catch((err) => {
    console.error("❌ Error sending booking confirmation emails:", err);
  });

  const payload = booking.toObject ? booking.toObject() : booking;
  return { ok: true, booking: payload };
}

async function sendConfirmationEmails({ ground, ownerId, date, items, meta, totalPrice }) {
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

    await sendBookingConfirmationEmail({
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
    await sendBookingConfirmationEmail({
      to: owner.email,
      subject: `New SportsBook booking: ${ground.name} — ${bookingDate}`,
      text: ownerTextLines.join("\n"),
      html: ownerHtml,
    });
  }
}
