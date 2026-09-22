import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import User from "@/models/User";
import { sendBookingCancellationEmail } from "@/lib/email";
import { sportyEmailWrapper, cancellationBodyHtml, ownerCancellationBodyHtml } from "@/lib/email-templates";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

const MIN_CANCELLATION_NOTICE_HOURS = 2;

function toLocalDateTime(dateStr, timeStr) {
  const [year, month, day] = String(dateStr || "").split("-").map(Number);
  const [hour, minute] = String(timeStr || "00:00").split(":").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, Number(hour) || 0, Number(minute) || 0, 0, 0);
}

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
export async function GET(request) {
  try {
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
    const update = { status: "cancelled" };

    {
      const earliestStartTime = getEarliestSlotStartTime(existingBooking);
      const bookingStart = toLocalDateTime(existingBooking.date, earliestStartTime);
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

    const updated = await Booking.findByIdAndUpdate(id, update, { new: true }).lean();

    // Send cancellation email when status is set to cancelled
    if (update.status === "cancelled") {
      const player = await User.findOne({ uid: updated.playerId }).lean();
      const owner = await User.findOne({ uid: updated.ownerId }).lean();
      const bookingDate = new Date(updated.date).toLocaleDateString();
      const slots = updated.slots || [];
      const slotLines = slots.map((s) => `Court ${s.court}: ${s.startTime} - ${s.endTime}`).join("\n");
      const slotsHtml = slots.map((s) => `Court ${s.court}: ${s.startTime} – ${s.endTime}`).join("<br/>");

      const playerTo = player?.email;
      if (playerTo) {
        const bodyHtml = cancellationBodyHtml({
          groundName: updated.groundName,
          bookingDate,
          slotsFormatted: slotsHtml,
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
          "If you did not request this, please contact support.",
        ].join("\n");
        sendBookingCancellationEmail({
          to: playerTo,
          subject: "Your SportsBook Booking Was Cancelled",
          text,
          html,
        });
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

        sendBookingCancellationEmail({
          to: ownerTo,
          subject: `Booking cancelled: ${updated.groundName} — ${bookingDate}`,
          text: ownerText,
          html: ownerHtml,
        });
      }
    }

    return NextResponse.json({ message: "Booking updated", booking: updated }, { status: 200 });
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
export async function DELETE(request) {
  try {
    const { uid, mongoUser } = await requireUser(request);
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });

    const existingBooking = await Booking.findById(id).lean();
    if (!existingBooking) return NextResponse.json({ message: "Booking not found" }, { status: 404 });

    const canDelete =
      uid === existingBooking.playerId ||
      uid === existingBooking.ownerId ||
      mongoUser.role === "admin";
    if (!canDelete) {
      return NextResponse.json(
        { message: "You do not have permission to delete this booking." },
        { status: 403 }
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

