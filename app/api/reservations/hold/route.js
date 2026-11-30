import { NextResponse } from "next/server";
import crypto from "crypto";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Reservation from "@/models/Reservation";
import Ground from "@/models/Ground";
import CheckoutOrder from "@/models/CheckoutOrder";
import {
  getLocalDateString,
  getFirstBookableHourForDate,
  isValidBookableYMD,
  parseSlotStartHour,
} from "@/lib/booking-datetime";
import { normalizeRequestedSlots } from "@/lib/booking/slots";
import { findSlotConflict } from "@/lib/booking/conflicts";
import { requireUser, AuthError } from "@/lib/auth/server-auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const DEFAULT_TTL_SECONDS = 5 * 60; // 5 minutes
const MAX_TTL_SECONDS = 15 * 60;

function generateGroupId() {
  return `rsv_${crypto.randomUUID()}`;
}

function parsePositiveInt(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

/**
 * POST /api/reservations/hold
 * Body:
 * {
 *   groundId: string,
 *   date: string,                       // YYYY-MM-DD (Asia/Karachi)
 *   slots: [{ startTime, endTime, court }],
 *   reservationGroupId?: string,
 *   ttlSeconds?: number
 * }
 *
 * Behavior:
 * - The player is always the verified caller.
 * - Slots must be whole hours on courts the (approved) ground actually has;
 *   see lib/booking/slots.js. At most MAX_SLOTS_PER_BOOKING per hold.
 * - A player holds one selection at a time: starting or refreshing a group
 *   releases their other groups (except ones currently in Stripe Checkout).
 * - Prevents holds if slots are already booked or owner-blocked, and the
 *   unique index prevents two players holding the same slot (409).
 */
export async function POST(request) {
  try {
    const { uid: playerId } = await requireUser(request);
    // The booking page refreshes its hold about once a minute; this leaves
    // plenty of room for normal use while stopping scripted slot-grabbing.
    const limited = await checkRateLimit(request, "reservations-hold", {
      limit: 30,
      windowMs: 60 * 1000,
      identifier: playerId,
    });
    if (!limited.allowed) return rateLimitResponse(limited.retryAfterSeconds);

    const body = await request.json().catch(() => ({}));
    const { groundId, date } = body;
    const reservationGroupId =
      (typeof body.reservationGroupId === "string" && body.reservationGroupId.trim()) || generateGroupId();

    const ttlSecondsRaw = parsePositiveInt(body.ttlSeconds);
    const ttlSeconds = ttlSecondsRaw ? Math.min(ttlSecondsRaw, MAX_TTL_SECONDS) : DEFAULT_TTL_SECONDS;

    if (!groundId || !date || !Array.isArray(body.slots) || body.slots.length === 0) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }
    if (!mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    const now = new Date();
    const todayStr = getLocalDateString(now);
    if (typeof date !== "string" || !isValidBookableYMD(date, todayStr)) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
    }

    await connectToDatabase();

    const ground = await Ground.findById(groundId).select("isActive numberOfCourts").lean();
    if (!ground || !ground.isActive) {
      return NextResponse.json({ message: "This ground is not available for booking." }, { status: 404 });
    }

    const normalized = normalizeRequestedSlots(body.slots, ground);
    if (!normalized.ok) {
      return NextResponse.json({ message: normalized.message }, { status: 400 });
    }
    const slots = normalized.slots;

    const firstBookableHour = getFirstBookableHourForDate(date, now);
    if (slots.some((s) => parseSlotStartHour(s.startTime) < firstBookableHour)) {
      return NextResponse.json({ message: "Cannot book time slots in the past" }, { status: 400 });
    }

    // Groups the player currently has in Stripe Checkout must keep their
    // holds until that session expires (see create-checkout-session).
    const groupsInCheckout = await CheckoutOrder.distinct("reservationGroupId", {
      playerId,
      status: "open",
      expiresAt: { $gt: now },
    });

    // One active selection per player: release their other groups so a
    // single account can't lock up a ground's whole schedule.
    await Reservation.deleteMany({
      playerId,
      reservationGroupId: { $nin: [reservationGroupId, ...groupsInCheckout] },
    });

    // Re-holding the same group replaces its previous holds (keeps the
    // selection in sync), but never shortens a hold that a checkout
    // session extended.
    const previous = await Reservation.find({ reservationGroupId, playerId })
      .select("expiresAt")
      .lean();
    const previousMax = previous.reduce((max, r) => Math.max(max, new Date(r.expiresAt).getTime()), 0);
    const expiresAt = new Date(Math.max(now.getTime() + ttlSeconds * 1000, previousMax));

    await Reservation.deleteMany({ reservationGroupId, playerId });

    // Proactively remove expired holds for these exact slot keys (TTL can lag).
    await Reservation.deleteMany({
      $or: slots.map((s) => ({
        groundId,
        date,
        startTime: s.startTime,
        court: s.court,
        expiresAt: { $lte: now },
      })),
    });

    const conflict = await findSlotConflict({ groundId, date, slots });
    if (conflict) {
      return NextResponse.json(
        {
          message:
            conflict.type === "blocked"
              ? "Selected slot is blocked by owner"
              : "Selected slot is already booked",
          blockedBy: conflict.type === "blocked" ? "owner" : "booking",
          slot: conflict.slot,
        },
        { status: 409 }
      );
    }

    // Create holds (unique index enforces no double holds)
    try {
      await Reservation.insertMany(
        slots.map((s) => ({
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
      if (e?.code === 11000) {
        // Don't leave a partial selection behind.
        await Reservation.deleteMany({ reservationGroupId, playerId });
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
        ttlSeconds: Math.round((expiresAt.getTime() - now.getTime()) / 1000),
        slots,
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
