import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";
import { getLocalDateString, isValidBookableYMD } from "@/lib/booking-datetime";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

const DEFAULT_TTL_SECONDS = 5 * 60; // 5 minutes

function generateGroupId() {
  // Good enough for a request-scoped group id (no crypto requirement here).
  return `rsv_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function parsePositiveInt(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

/**
 * POST /api/reservations/hold
 * Body:
 * {
 *   playerId: string,
 *   groundId: string,
 *   date: string,
 *   slots: [{ startTime, endTime, court }],
 *   reservationGroupId?: string,
 *   ttlSeconds?: number
 * }
 *
 * Behavior:
 * - Deletes expired holds for the requested slots.
 * - Creates/refreshes holds for this player (optionally replacing an existing group).
 * - Prevents holds if slots are already booked or owner-blocked.
 * - Prevents holds if another active reservation already exists (409).
 */
export async function POST(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const { groundId, date, slots } = body;
    const reservationGroupId = (body.reservationGroupId || "").trim() || generateGroupId();

    const ttlSecondsRaw = parsePositiveInt(body.ttlSeconds);
    const ttlSeconds = ttlSecondsRaw ? Math.min(ttlSecondsRaw, 15 * 60) : DEFAULT_TTL_SECONDS;

    if (!groundId || !date || !Array.isArray(slots) || slots.length === 0) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }

    // Basic slot validation
    const normalizedSlots = slots
      .map((s) => ({
        startTime: String(s?.startTime || ""),
        endTime: String(s?.endTime || ""),
        court: parsePositiveInt(s?.court),
      }))
      .filter((s) => s.startTime && s.endTime && s.court);

    if (normalizedSlots.length !== slots.length) {
      return NextResponse.json({ message: "Invalid slot data" }, { status: 400 });
    }

    const todayStr = getLocalDateString();
    if (!isValidBookableYMD(date, todayStr)) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
    }

    await connectToDatabase();

    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

    // If caller is re-holding the same group, replace its previous holds for this ground/date
    // to keep selection in sync.
    await Reservation.deleteMany({
      reservationGroupId,
      playerId,
      groundId,
      date,
    });

    // Proactively remove expired holds for these exact slot keys (TTL can lag).
    const orKeys = normalizedSlots.map((s) => ({
      groundId,
      date,
      startTime: s.startTime,
      court: s.court,
      expiresAt: { $lte: now },
    }));
    if (orKeys.length > 0) {
      await Reservation.deleteMany({ $or: orKeys });
    }

    // Conflict checks: bookings + owner blocks (fast fail before insert)
    for (const s of normalizedSlots) {
      const blocked = await TimeBlock.findOne({
        groundId,
        date,
        startTime: s.startTime,
        endTime: s.endTime,
        court: s.court,
        isActive: true,
      }).lean();
      if (blocked) {
        return NextResponse.json(
          { message: "Selected slot is blocked by owner", blockedBy: "owner", slot: s },
          { status: 409 }
        );
      }

      const booked = await Booking.findOne({
        groundId,
        date,
        status: { $in: ["confirmed", "pending"] },
        slots: { $elemMatch: { startTime: s.startTime, endTime: s.endTime, court: s.court } },
      }).lean();
      if (booked) {
        return NextResponse.json(
          { message: "Selected slot is already booked", blockedBy: "booking", slot: s },
          { status: 409 }
        );
      }
    }

    // Create holds (unique index enforces no double holds)
    try {
      await Reservation.insertMany(
        normalizedSlots.map((s) => ({
          reservationGroupId,
          playerId,
          groundId,
          date,
          startTime: s.startTime,
          endTime: s.endTime,
          court: s.court,
          expiresAt,
        })),
        { ordered: true }
      );
    } catch (e) {
      // Duplicate key -> someone else holds the slot right now.
      if (e?.code === 11000) {
        return NextResponse.json(
          { message: "One or more selected slots are currently reserved by another user." },
          { status: 409 }
        );
      }
      throw e;
    }

    return NextResponse.json(
      {
        reservationGroupId,
        expiresAt: expiresAt.toISOString(),
        ttlSeconds,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error holding reservations:", error);
    return NextResponse.json(
      { message: "Failed to hold slots" },
      { status: 500 }
    );
  }
}

