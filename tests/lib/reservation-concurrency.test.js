import { describe, it, expect, beforeAll } from "vitest";
import mongoose from "mongoose";
import Reservation from "@/models/Reservation";

// Proves the double-booking guarantee the whole booking flow relies on:
// the unique compound index on {groundId, date, startTime, court} rejects
// a second concurrent hold for the same slot, at the database layer --
// not just in application code that could race.
describe("Reservation slot-hold uniqueness (double-booking guard)", () => {
  // Mongoose builds indexes in the background after a model's first use;
  // against a freshly created database, that build can still be in flight
  // when the very first test below fires its two concurrent inserts, which
  // would let both succeed and make the test flaky. Waiting for index
  // build completion here removes that race without touching the app's
  // own (unrelated) startup path.
  beforeAll(async () => {
    await Reservation.init();
  });

  it("allows only one of two concurrent holds for the exact same slot", async () => {
    const groundId = new mongoose.Types.ObjectId();
    const slot = {
      groundId,
      date: "2026-12-01",
      startTime: "10:00",
      endTime: "11:00",
      court: 1,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    };

    const [resultA, resultB] = await Promise.allSettled([
      Reservation.create({ ...slot, reservationGroupId: "group-A", playerId: "player-A" }),
      Reservation.create({ ...slot, reservationGroupId: "group-B", playerId: "player-B" }),
    ]);

    const outcomes = [resultA.status, resultB.status];
    expect(outcomes.filter((s) => s === "fulfilled")).toHaveLength(1);
    expect(outcomes.filter((s) => s === "rejected")).toHaveLength(1);

    const rejected = resultA.status === "rejected" ? resultA : resultB;
    expect(rejected.reason.code).toBe(11000); // MongoDB duplicate-key error

    const remaining = await Reservation.find({ groundId, date: slot.date, startTime: slot.startTime, court: slot.court });
    expect(remaining).toHaveLength(1);
  });

  it("allows different courts at the same time to be held independently", async () => {
    const groundId = new mongoose.Types.ObjectId();
    const base = { groundId, date: "2026-12-01", startTime: "10:00", endTime: "11:00", expiresAt: new Date(Date.now() + 5 * 60 * 1000) };

    await Reservation.create({ ...base, court: 1, reservationGroupId: "g1", playerId: "player-A" });
    await Reservation.create({ ...base, court: 2, reservationGroupId: "g2", playerId: "player-B" });

    const all = await Reservation.find({ groundId, date: base.date });
    expect(all).toHaveLength(2);
  });

  it("has a TTL index on expiresAt so abandoned holds self-expire", () => {
    const indexes = Reservation.schema.indexes();
    const ttlIndex = indexes.find(([fields, options]) => fields.expiresAt !== undefined && options?.expireAfterSeconds !== undefined);
    expect(ttlIndex).toBeDefined();
    expect(ttlIndex[1].expireAfterSeconds).toBe(0);
  });
});
