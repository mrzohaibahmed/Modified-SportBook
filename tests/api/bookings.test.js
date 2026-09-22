import { describe, it, expect, vi } from "vitest";
import mongoose from "mongoose";
import { decodeTestToken } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
  }),
}));

const { GET, PUT, DELETE } = await import("@/app/api/bookings/route");
const User = (await import("@/models/User")).default;
const Booking = (await import("@/models/Booking")).default;

async function seedUser(uid, role) {
  return User.create({ uid, email: `${uid}@test.com`, role, name: uid });
}

async function seedBooking({ playerId = "player-1", ownerId = "owner-1", hoursFromNow = 48 } = {}) {
  const start = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  const date = start.toISOString().slice(0, 10);
  const hh = String(start.getHours()).padStart(2, "0");
  return Booking.create({
    playerId,
    ownerId,
    groundId: new mongoose.Types.ObjectId(),
    groundName: "Test Ground",
    date,
    slots: [{ startTime: `${hh}:00`, endTime: `${String(start.getHours() + 1).padStart(2, "0")}:00`, court: 1 }],
    totalPrice: 1000,
    status: "confirmed",
  });
}

describe("GET /api/bookings", () => {
  it("rejects an empty query (no dumping every booking in the system)", async () => {
    const req = makeRequest("http://test/api/bookings");
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it("returns bookings scoped by the provided filter", async () => {
    await seedBooking({ playerId: "player-1" });
    await seedBooking({ playerId: "player-2" });
    const req = makeRequest("http://test/api/bookings?playerId=player-1");
    const res = await GET(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].playerId).toBe("player-1");
  });
});

describe("PUT /api/bookings (cancel)", () => {
  it("rejects an unauthenticated request", async () => {
    const booking = await seedBooking();
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      body: { id: String(booking._id), status: "cancelled" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(401);
  });

  it("rejects cancellation by someone who is not the player, the owner, or an admin", async () => {
    await seedUser("player-2", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1" });
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      headers: authHeader("token-player-2"),
      body: { id: String(booking._id), status: "cancelled" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(403);

    const stillConfirmed = await Booking.findById(booking._id).lean();
    expect(stillConfirmed.status).toBe("confirmed");
  });

  it("allows the booking's own player to cancel it", async () => {
    await seedUser("player-1", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 48 });
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      headers: authHeader("token-player-1"),
      body: { id: String(booking._id), status: "cancelled" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(200);

    const updated = await Booking.findById(booking._id).lean();
    expect(updated.status).toBe("cancelled");
  });

  it("cannot be used to mass-assign other fields (e.g. totalPrice, playerId)", async () => {
    await seedUser("player-1", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 48 });
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      headers: authHeader("token-player-1"),
      body: { id: String(booking._id), status: "cancelled", totalPrice: 1, playerId: "player-2" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(200);

    const updated = await Booking.findById(booking._id).lean();
    expect(updated.totalPrice).toBe(1000); // unchanged
    expect(updated.playerId).toBe("player-1"); // unchanged
  });

  it("rejects cancellation inside the 2-hour notice window", async () => {
    await seedUser("player-1", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 1 });
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      headers: authHeader("token-player-1"),
      body: { id: String(booking._id), status: "cancelled" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(400);
  });

  it("allows an admin to cancel any booking", async () => {
    await seedUser("admin-1", "admin");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 48 });
    const req = makeRequest("http://test/api/bookings", {
      method: "PUT",
      headers: authHeader("token-admin-1"),
      body: { id: String(booking._id), status: "cancelled" },
    });
    const res = await PUT(req);
    expect(res.status).toBe(200);
  });
});

describe("DELETE /api/bookings", () => {
  it("rejects an unauthenticated request", async () => {
    const booking = await seedBooking();
    const req = makeRequest(`http://test/api/bookings?id=${booking._id}`, { method: "DELETE" });
    const res = await DELETE(req);
    expect(res.status).toBe(401);
  });

  it("rejects deletion by a caller who does not own the booking", async () => {
    await seedUser("player-2", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1" });
    const req = makeRequest(`http://test/api/bookings?id=${booking._id}`, {
      method: "DELETE",
      headers: authHeader("token-player-2"),
    });
    const res = await DELETE(req);
    expect(res.status).toBe(403);

    expect(await Booking.findById(booking._id)).not.toBeNull();
  });
});
