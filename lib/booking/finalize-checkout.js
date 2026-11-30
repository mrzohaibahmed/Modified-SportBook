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
// checks, the automatic refund, the Reservation cleanup) lives here once
// instead of being duplicated and risking drift between the two entry
// points.
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import Reservation from "@/models/Reservation";
import User from "@/models/User";
import CheckoutOrder from "@/models/CheckoutOrder";
import { sendBookingConfirmationEmail } from "@/lib/email";
import { sportyEmailWrapper, confirmationBodyHtml, ownerNewBookingBodyHtml } from "@/lib/email-templates";
import { formatPKR } from "@/lib/currency";
import { formatYMDForDisplay } from "@/lib/booking-datetime";
import { computeItemsTotalPrice } from "@/lib/dynamic-pricing";
import { findSlotConflict } from "@/lib/booking/conflicts";
import { refundPaymentIntent } from "@/lib/booking/refunds";
import { runInBackground } from "@/lib/background";
import { reportWarning } from "@/lib/monitoring";

const REFUNDED_SUFFIX =
  "Your payment has been refunded in full; it can take 5-10 business days to appear on your statement.";

function extractPaymentIntentId(session) {
  const pi = session.payment_intent;
  return typeof pi === "string" ? pi : pi?.id;
}

function extractMetadata(session) {
  const pi = session.payment_intent;
  return (typeof pi === "object" && pi?.metadata) || session.metadata || {};
}

function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

// An index from an old schema (top-level startTime/court) makes every
// multi-slot booking fail with E11000. Dropping it is idempotent, but there
// is no reason to attempt it on every single checkout -- once per process
// is enough.
let legacyIndexCheck = null;
function dropLegacyBookingIndexOnce() {
  if (!legacyIndexCheck) {
    legacyIndexCheck = Booking.collection
      .dropIndex("groundId_1_date_1_startTime_1_court_1")
      .catch((e) => {
        // 26 = collection doesn't exist yet, 27 = index not found: both fine.
        if (e?.code !== 26 && e?.code !== 27) {
          console.warn("Drop old booking index (ok if missing):", e?.message);
        }
      });
  }
  return legacyIndexCheck;
}

/**
 * Booking details for a session: from its CheckoutOrder (current flow), or
 * from the metadata itself for sessions created before CheckoutOrder
 * existed.
 */
async function loadCheckoutDetails(metadata) {
  const orderId = metadata.checkoutOrderId;
  if (orderId && mongoose.Types.ObjectId.isValid(orderId)) {
    const order = await CheckoutOrder.findById(orderId).lean();
    if (order) {
      return {
        order,
        playerId: order.playerId,
        ownerId: order.ownerId,
        groundId: String(order.groundId),
        date: order.date,
        reservationGroupId: order.reservationGroupId,
        items: order.items || [],
        meta: order.meta || {},
      };
    }
  }

  return {
    order: null,
    playerId: metadata.playerId,
    ownerId: metadata.ownerId,
    groundId: metadata.groundId,
    date: metadata.date,
    reservationGroupId: metadata.reservationGroupId,
    items: parseJson(metadata.items, []),
    meta: parseJson(metadata.meta, {}),
  };
}

/**
 * A payment succeeded but cannot become a booking: refund it in full.
 *
 * Throws if the refund itself fails, so the webhook answers 5xx and Stripe
 * redelivers the event (and the browser's confirm call can be retried).
 * The idempotency key is per payment, so the webhook, the confirm call and
 * any retries can never refund twice.
 */
async function refundUnfulfillablePayment({ order, paymentIntentId, code, message }) {
  if (!paymentIntentId) {
    return { ok: false, code, message: `${message} Please contact support with your payment reference.` };
  }

  const refund = await refundPaymentIntent({
    paymentIntentId,
    idempotencyKey: `auto-refund-${paymentIntentId}`,
    metadata: { reason: code, ...(order ? { checkoutOrderId: String(order._id) } : {}) },
  });

  if (order) {
    await CheckoutOrder.updateOne(
      { _id: order._id },
      {
        $set: {
          status: "refunded",
          refundId: refund.id || order.refundId,
          failureCode: code,
          paymentIntentId,
        },
      }
    );
  }
  reportWarning("Automatically refunded a payment that couldn't become a booking", {
    paymentIntentId,
    code,
    checkoutOrderId: order ? String(order._id) : undefined,
  });
  return { ok: false, code, refunded: true, message: `${message} ${REFUNDED_SUFFIX}` };
}

/**
 * @param {import('stripe').Stripe.Checkout.Session} session
 * @returns {Promise<{ok: true, booking: object, alreadyExisted?: boolean}
 *                 | {ok: false, code: string, message: string, refunded?: boolean}>}
 */
export async function finalizeCheckoutSession(session) {
  if (session.payment_status !== "paid") {
    return { ok: false, code: "not_paid", message: `Payment not completed (${session.payment_status})` };
  }

  const paymentIntentId = extractPaymentIntentId(session);
  const metadata = extractMetadata(session);

  await connectToDatabase();
  await dropLegacyBookingIndexOnce();

  // Strong idempotency: check before doing any other work, so a redelivered
  // webhook or a retried client confirm both short-circuit immediately.
  if (paymentIntentId) {
    const existingByPi = await Booking.findOne({ paymentIntentId }).lean();
    if (existingByPi) {
      return { ok: true, booking: existingByPi, alreadyExisted: true };
    }
  }

  const { order, playerId, ownerId, groundId, date, reservationGroupId, items, meta } =
    await loadCheckoutDetails(metadata);

  // Without these we can't tell this session belongs to this app at all
  // (the Stripe account might also be used elsewhere), so no auto-refund.
  if (!playerId || !ownerId || !groundId || !date || !items.length || !reservationGroupId) {
    return { ok: false, code: "invalid_metadata", message: "Missing booking metadata on payment intent" };
  }

  if (order?.status === "refunded") {
    return {
      ok: false,
      code: order.failureCode || "refunded",
      refunded: true,
      message: `This booking could not be completed. ${REFUNDED_SUFFIX}`,
    };
  }

  const ground = await Ground.findById(groundId).lean();
  if (!ground) {
    return refundUnfulfillablePayment({
      order,
      paymentIntentId,
      code: "ground_not_found",
      message: "The ground for this booking is no longer available.",
    });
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

  // If holds expired during Checkout we can still finalize -- payment
  // succeeded and the conflict check below still prevents double-booking.
  if (holds.length > 0) {
    const holdKey = (h) => `${h.startTime}|${h.endTime}|${Number(h.court)}`;
    const holdSet = new Set(holds.map(holdKey));
    const missing = items.filter(
      (it) => !holdSet.has(`${it.startTime}|${it.endTime}|${Number(it.court)}`)
    );
    if (missing.length > 0) {
      return refundUnfulfillablePayment({
        order,
        paymentIntentId,
        code: "paid_slots_not_reserved",
        message: "Some of the slots you paid for were no longer reserved for you.",
      });
    }
  }

  // Owner blocks added after the player started checkout don't override a
  // paid hold, so only existing bookings count as conflicts here.
  const conflict = await findSlotConflict({ groundId, date, slots: items, includeOwnerBlocks: false });
  if (conflict) {
    return refundUnfulfillablePayment({
      order,
      paymentIntentId,
      code: "slot_conflict",
      message: "One of your slots was booked by another player before your payment completed.",
    });
  }

  // Record what Stripe actually charged rather than recomputing it.
  let totalPrice;
  if (typeof session.amount_total === "number") {
    totalPrice = session.amount_total / 100;
  } else if (typeof order?.totalPricePkr === "number") {
    totalPrice = order.totalPricePkr;
  } else {
    try {
      totalPrice = computeItemsTotalPrice(items);
    } catch {
      totalPrice = 0;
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
      checkoutOrderId: order?._id,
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

  if (order) {
    await CheckoutOrder.updateOne(
      { _id: order._id },
      { $set: { status: "completed", bookingId: booking._id, paymentIntentId } }
    );
  }

  // Release holds once booking is confirmed.
  await Reservation.deleteMany({ reservationGroupId, playerId, groundId, date });

  runInBackground(
    () => sendConfirmationEmails({ ground, ownerId, date, items, meta, totalPrice }),
    "booking confirmation emails"
  );

  const payload = booking.toObject ? booking.toObject() : booking;
  return { ok: true, booking: payload };
}

async function sendConfirmationEmails({ ground, ownerId, date, items, meta, totalPrice }) {
  const bookingDate = formatYMDForDisplay(date);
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
