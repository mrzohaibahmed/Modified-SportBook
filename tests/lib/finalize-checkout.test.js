import { describe, it, expect, beforeEach } from "vitest";
import mongoose from "mongoose";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import Reservation from "@/models/Reservation";
import { finalizeCheckoutSession } from "@/lib/booking/finalize-checkout";

function makeSession({ paymentIntentId = "pi_test_1", metadata } = {}) {
  return {
    id: "cs_test_1",
    payment_status: "paid",
    payment_intent: paymentIntentId,
    metadata,
  };
}

describe("finalizeCheckoutSession", () => {
  let groundId;

  beforeEach(async () => {
    const ground = await Ground.create({
      ownerId: "owner-1",
      name: "Test Arena",
      address: "1 Test St, Lahore",
      pricePerHour: 1000,
      sportType: "Futsal",
      isActive: true,
    });
    groundId = String(ground._id);

    await Reservation.create({
      reservationGroupId: "group-1",
      playerId: "player-1",
      groundId,
      date: "2026-12-01",
      startTime: "10:00",
      endTime: "11:00",
      court: 1,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });
  });

  const validMetadata = () => ({
    playerId: "player-1",
    ownerId: "owner-1",
    groundId,
    date: "2026-12-01",
    reservationGroupId: "group-1",
    items: JSON.stringify([{ startTime: "10:00", endTime: "11:00", court: 1, pricePerHour: 1000 }]),
    meta: JSON.stringify({ playerName: "Player One", playerEmail: "" }),
  });

  it("rejects a session that has not actually been paid", async () => {
    const session = makeSession({ metadata: validMetadata() });
    session.payment_status = "unpaid";
    const result = await finalizeCheckoutSession(session);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("not_paid");
  });

  it("rejects a session with missing booking metadata", async () => {
    const session = makeSession({ metadata: { playerId: "player-1" } });
    const result = await finalizeCheckoutSession(session);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("invalid_metadata");
  });

  it("creates exactly one Booking for a valid paid session, and releases the hold", async () => {
    const session = makeSession({ metadata: validMetadata() });
    const result = await finalizeCheckoutSession(session);

    expect(result.ok).toBe(true);
    expect(result.alreadyExisted).toBeFalsy();
    expect(result.booking.playerId).toBe("player-1");
    expect(result.booking.status).toBe("confirmed");
    expect(result.booking.paymentIntentId).toBe("pi_test_1");

    const bookingsInDb = await Booking.find({ paymentIntentId: "pi_test_1" });
    expect(bookingsInDb).toHaveLength(1);

    const remainingHolds = await Reservation.find({ reservationGroupId: "group-1" });
    expect(remainingHolds).toHaveLength(0);
  });

  it("is idempotent: finalizing the same paid session twice creates only one Booking", async () => {
    // Simulates the exact scenario Phase 4 closed: the client's own
    // /api/stripe/confirm call and Stripe's webhook both racing to
    // finalize the same session.
    const session = makeSession({ metadata: validMetadata() });

    const [first, second] = await Promise.all([
      finalizeCheckoutSession(session),
      finalizeCheckoutSession(session),
    ]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    // Exactly one of the two calls did the actual creation; the other
    // found it already existed (via the pre-check or the E11000 fallback).
    expect([first.alreadyExisted, second.alreadyExisted].filter(Boolean).length).toBeGreaterThanOrEqual(1);

    const bookingsInDb = await Booking.find({ paymentIntentId: "pi_test_1" });
    expect(bookingsInDb).toHaveLength(1);
  });

  it("rejects when the slot was booked by someone else between hold and confirm", async () => {
    await Booking.create({
      playerId: "someone-else",
      ownerId: "owner-1",
      groundId,
      groundName: "Test Arena",
      date: "2026-12-01",
      slots: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
      totalPrice: 1000,
      status: "confirmed",
    });

    const session = makeSession({ paymentIntentId: "pi_test_2", metadata: validMetadata() });
    const result = await finalizeCheckoutSession(session);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("slot_conflict");
  });
});
