import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import User from "@/models/User";
import { sendBookingCancellationEmail } from "@/lib/email";
import { sportyEmailWrapper, cancellationBodyHtml, ownerCancellationBodyHtml } from "@/lib/email-templates";
import { requireUser, requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { refundPaymentIntent } from "@/lib/booking/refunds";
import { zonedDateTimeToDate, formatYMDForDisplay } from "@/lib/booking-datetime";
import { formatPKR } from "@/lib/currency";
import { runInBackground } from "@/lib/background";
import { reportError } from "@/lib/monitoring";

const MIN_CANCELLATION_NOTICE_HOURS = 2;
const CANCELLABLE_STATUSES = ["confirmed", "pending"];

function toMinutes(timeStr) {
  const [hour, minute] = String(timeStr || "00:00").split(":").map(Number);
  return (Number(hour) || 0) * 60 + (Number(minute) || 0);
}

function getEarliestSlotStartTime(booking) {
  const slots = Array.isArray(booking?.slots) && booking.slots.length > 0
    ? booking.slots
    : [{ startTime: booking?.startTime }];

  return slots.reduce((earliest, slot) => {
    const current = String(slot?.startTime || "00:00");
    return toMinutes(current) < toMinutes(earliest) ? current : earliest;
  }, "23:59");
}

// GET /api/bookings
// Query params supported: playerId, ownerId, groundId
//
// Full booking records (with player names/emails for owners) are private:
// a caller may only read their own bookings as a player, bookings on their
// own grounds as an owner, or anything as an admin. Public "which slots are
// taken" data lives at GET /api/bookings/occupied instead.
export async function GET(request) {
  try {
    const { uid, mongoUser } = await requireUser(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get("playerId");
    const ownerId = searchParams.get("ownerId");
    const groundId = searchParams.get("groundId");

    if (!playerId && !ownerId && !groundId) {
      return NextResponse.json(
        { message: "At least one of playerId, ownerId, or groundId is required." },
        { status: 400 }
      );
    }

    const isAdmin = mongoUser.role === "admin";
    if (!isAdmin) {
      const forbidden = NextResponse.json(
        { message: "You do not have permission to view these bookings." },
        { status: 403 }
      );
      if (playerId && playerId !== uid) return forbidden;
      if (ownerId && ownerId !== uid) return forbidden;
      if (groundId && playerId !== uid && ownerId !== uid) {
        if (!mongoose.Types.ObjectId.isValid(groundId)) {
          return NextResponse.json({ message: "Invalid ground id" }, { status: 400 });
        }
        const ground = await Ground.findById(groundId).select("ownerId").lean();
        if (!ground || ground.ownerId !== uid) return forbidden;
      }
    }

    const query = {};
    if (playerId) query.playerId = playerId;
    if (ownerId) query.ownerId = ownerId;
    if (groundId) query.groundId = groundId;

    let bookings = await Booking.find(query).sort({ createdAt: -1 }).lean();

    if (ownerId && bookings.length > 0) {
      const playerIds = [...new Set(bookings.map((b) => b.playerId).filter(Boolean))];
      if (playerIds.length > 0) {
        const players = await User.find({ uid: { $in: playerIds } })
          .select("uid name email")
          .lean();
        const byUid = Object.fromEntries(players.map((p) => [p.uid, p]));
        bookings = bookings.map((b) => ({
          ...b,
          playerName: byUid[b.playerId]?.name || b.playerName,
          playerEmail: byUid[b.playerId]?.email ?? "",
        }));
      }
    }

    return NextResponse.json(bookings, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error fetching bookings:", error);
    return NextResponse.json(
      { message: "Failed to fetch bookings" },
      { status: 500 }
    );
  }
}

// Note: there is deliberately no POST handler here. Bookings are only ever
// created through the Stripe-mediated flow (create-checkout-session ->
// Stripe -> confirm/webhook -> lib/booking/finalize-checkout.js), which is
// the only path with an atomic Reservation hold backing it. A prior direct
// POST /api/bookings existed but had zero callers in the UI and created
// bookings via a check-then-write race with no hold protecting it -- it was
// removed rather than hardened, since nothing in the app needs it.

// PUT /api/bookings
// Only cancellation is supported through this route -- the caller may never
// mass-assign arbitrary fields (playerId, ownerId, totalPrice, status other
// than "cancelled", etc).
export async function PUT(request) {
  try {
    const { uid, mongoUser } = await requireUser(request);
    await connectToDatabase();
    const body = await request.json();
    const { id, status } = body;
    if (!id) return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });
    // Must be a plain id string: a JSON object like {"$ne": null} would
    // otherwise be treated as a query operator.
    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 });
    }

    const existingBooking = await Booking.findById(id).lean();
    if (!existingBooking) return NextResponse.json({ message: "Booking not found" }, { status: 404 });

    const canModify =
      uid === existingBooking.playerId ||
      uid === existingBooking.ownerId ||
      mongoUser.role === "admin";
    if (!canModify) {
      return NextResponse.json(
        { message: "You do not have permission to modify this booking." },
        { status: 403 }
      );
    }

    if (status !== "cancelled") {
      return NextResponse.json(
        { message: "Unsupported update. Only cancellation is allowed through this endpoint." },
        { status: 400 }
      );
    }
    if (existingBooking.status === "cancelled") {
      return NextResponse.json({ message: "This booking is already cancelled." }, { status: 409 });
    }
    if (!CANCELLABLE_STATUSES.includes(existingBooking.status)) {
      return NextResponse.json(
        { message: "Only upcoming bookings can be cancelled." },
        { status: 400 }
      );
    }

    {
      const earliestStartTime = getEarliestSlotStartTime(existingBooking);
      const bookingStart = zonedDateTimeToDate(existingBooking.date, earliestStartTime);
      if (!bookingStart) {
        return NextResponse.json(
          { message: "Invalid booking date or time. Unable to process cancellation." },
          { status: 400 }
        );
      }

      const minimumNoticeMs = MIN_CANCELLATION_NOTICE_HOURS * 60 * 60 * 1000;
      const remainingMs = bookingStart.getTime() - Date.now();
      if (remainingMs < minimumNoticeMs) {
        return NextResponse.json(
          { message: "Booking can only be cancelled at least 2 hours before the selected slot time." },
          { status: 400 }
        );
      }
    }

    // Refund first, cancel second: if the refund fails the booking stays as
    // it was, so a player is never left "cancelled" without their money.
    // The idempotency key is per booking, so a double-click or a retry can
    // never refund twice.
    let refund = null;
    if (existingBooking.paymentIntentId && !existingBooking.refundId) {
      try {
        refund = await refundPaymentIntent({
          paymentIntentId: existingBooking.paymentIntentId,
          idempotencyKey: `cancel-refund-${existingBooking._id}`,
          metadata: { bookingId: String(existingBooking._id), cancelledBy: uid },
        });
      } catch (refundError) {
        reportError(refundError, { message: "Refund failed while cancelling a booking", bookingId: String(existingBooking._id) });
        return NextResponse.json(
          {
            message:
              "We couldn't process your refund right now, so the booking has not been cancelled. Please try again in a few minutes.",
          },
          { status: 502 }
        );
      }
    }

    const now = new Date();
    const update = {
      status: "cancelled",
      cancelledAt: now,
      cancelledBy: uid,
      ...(refund
        ? {
            refundId: refund.id || undefined,
            refundStatus: refund.status,
            refundAmount: refund.amount != null ? refund.amount / 100 : existingBooking.totalPrice,
            refundedAt: now,
          }
        : {}),
    };

    // Conditional update so two concurrent cancels can't both "win".
    const updated = await Booking.findOneAndUpdate(
      { _id: id, status: { $in: CANCELLABLE_STATUSES } },
      { $set: update },
      { new: true }
    ).lean();
    if (!updated) {
      return NextResponse.json({ message: "This booking is already cancelled." }, { status: 409 });
    }

    const refundedAmount = refund ? update.refundAmount : null;
    const refundLine = refund
      ? `A full refund of ${formatPKR(refundedAmount)} has been issued to your original payment method. It can take 5-10 business days to appear.`
      : null;

    // Send cancellation emails
    {
      const player = await User.findOne({ uid: updated.playerId }).lean();
      const owner = await User.findOne({ uid: updated.ownerId }).lean();
      const bookingDate = formatYMDForDisplay(updated.date);
      const slots = updated.slots || [];
      const slotLines = slots.map((s) => `Court ${s.court}: ${s.startTime} - ${s.endTime}`).join("\n");
      const slotsHtml = slots.map((s) => `Court ${s.court}: ${s.startTime} – ${s.endTime}`).join("<br/>");

      const playerTo = player?.email;
      if (playerTo) {
        const bodyHtml = cancellationBodyHtml({
          groundName: updated.groundName,
          bookingDate,
          slotsFormatted: slotsHtml,
          refundLine,
        });
        const html = sportyEmailWrapper({
          title: "Booking Cancelled",
          bodyHtml,
          type: "cancellation",
          showHeroImage: true,
        });
        const text = [
          "Your booking has been cancelled.",
          "",
          `Ground: ${updated.groundName}`,
          `Date: ${bookingDate}`,
          "Slots:",
          slotLines,
          "",
          ...(refundLine ? [refundLine, ""] : []),
          "If you did not request this, please contact support.",
        ].join("\n");
        runInBackground(() => sendBookingCancellationEmail({
          to: playerTo,
          subject: "Your SportsBook Booking Was Cancelled",
          text,
          html,
        }), "player cancellation email");
      }

      const ownerTo = owner?.email;
      if (ownerTo) {
        const ownerBodyHtml = ownerCancellationBodyHtml({
          ownerName: owner?.name || "there",
          playerName: player?.name || "A player",
          playerEmail: player?.email || "",
          groundName: updated.groundName,
          bookingDate,
          slotsFormatted: slotsHtml,
        });
        const ownerHtml = sportyEmailWrapper({
          title: "Booking Cancelled",
          bodyHtml: ownerBodyHtml,
          type: "cancellation",
          showHeroImage: true,
        });
        const ownerText = [
          `Hi ${owner?.name || "there"},`,
          "",
          `${player?.name || "A player"} cancelled a confirmed booking for your ground.`,
          ...(player?.email ? [`Player email: ${player.email}`, ""] : []),
          `Ground: ${updated.groundName}`,
          `Date: ${bookingDate}`,
          "Cancelled slots:",
          slotLines,
          "",
          "You can review your updated schedule from the owner dashboard.",
        ].join("\n");

        runInBackground(() => sendBookingCancellationEmail({
          to: ownerTo,
          subject: `Booking cancelled: ${updated.groundName} — ${bookingDate}`,
          text: ownerText,
          html: ownerHtml,
        }), "owner cancellation email");
      }
    }

    return NextResponse.json(
      {
        message: refund ? `Booking cancelled. ${refundLine}` : "Booking cancelled.",
        booking: updated,
        refund: refund
          ? { id: refund.id, status: refund.status, amount: refundedAmount }
          : null,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error updating booking:", error);
    return NextResponse.json(
      { message: "Failed to update booking" },
      { status: 500 }
    );
  }
}

// DELETE /api/bookings?id=...
// Admin-only. Bookings are payment records -- players and owners cancel
// (which refunds) instead of deleting, so the history and the money trail
// can't be erased. Paid bookings must be cancelled/refunded first.
export async function DELETE(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 });
    }

    const existingBooking = await Booking.findById(id).lean();
    if (!existingBooking) return NextResponse.json({ message: "Booking not found" }, { status: 404 });

    if (existingBooking.paymentIntentId && existingBooking.status !== "cancelled") {
      return NextResponse.json(
        { message: "Cancel (and refund) a paid booking before deleting it." },
        { status: 409 }
      );
    }

    await Booking.findByIdAndDelete(id);
    return NextResponse.json({ message: "Booking deleted" }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error deleting booking:", error);
    return NextResponse.json(
      { message: "Failed to delete booking" },
      { status: 500 }
    );
  }
}

