import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import TimeBlock from "@/models/TimeBlock";
import User from "@/models/User";
import { sendBookingCancellationEmail } from "@/lib/email";
import { sportyEmailWrapper, cancellationBodyHtml, ownerCancellationBodyHtml } from "@/lib/email-templates";
import { getLocalDateString, getFirstBookableHourForDate, parseSlotStartHour, isValidBookableYMD } from "@/lib/booking-datetime";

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

    const now = new Date();
    const todayStr = getLocalDateString(now);
    if (!isValidBookableYMD(date, todayStr)) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
    }
    const sh = parseSlotStartHour(startTime);
    if (date === getLocalDateString(now) && sh < getFirstBookableHourForDate(date, now)) {
      return NextResponse.json({ message: "Cannot book time slots in the past" }, { status: 400 });
    }

    const booking = await Booking.create({
      playerId,
      ownerId,
      groundId,
      groundName: groundName || ground.name,
      groundImage: groundImage || ground.images?.[0],
      groundLatitude: typeof ground.latitude === "number" ? ground.latitude : undefined,
      groundLongitude: typeof ground.longitude === "number" ? ground.longitude : undefined,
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

    const existingBooking = await Booking.findById(id).lean();
    if (!existingBooking) return NextResponse.json({ message: "Booking not found" }, { status: 404 });

    if (update.status === "cancelled") {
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

