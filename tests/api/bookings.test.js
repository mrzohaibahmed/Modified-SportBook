import { describe, it, expect, vi } from "vitest";
import mongoose from "mongoose";
import { decodeTestToken, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";
import { makeFakeStripe } from "../helpers/fake-stripe";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

const { GET, PUT, DELETE } = await import("@/app/api/bookings/route");
const { GET: GET_OCCUPIED } = await import("@/app/api/bookings/occupied/route");
const User = (await import("@/models/User")).default;
const Booking = (await import("@/models/Booking")).default;
const Ground = (await import("@/models/Ground")).default;
const { __setStripeClientForTests } = await import("@/lib/stripe");
const { getLocalDateString, getLocalHour } = await import("@/lib/booking-datetime");

async function seedUser(uid, role) {
  return User.create({ uid, email: `${uid}@test.com`, role, name: uid });
}

// Booking times are Lahore wall-clock time, so seed them that way.
async function seedBooking({
  playerId = "player-1",
  ownerId = "owner-1",
  hoursFromNow = 48,
  groundId = new mongoose.Types.ObjectId(),
  paymentIntentId,
} = {}) {
  const start = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  const hour = getLocalHour(start);
  return Booking.create({
    playerId,
    ownerId,
    groundId,
    groundName: "Test Ground",
    date: getLocalDateString(start),
    slots: [
      {
        startTime: `${String(hour).padStart(2, "0")}:00`,
        endTime: `${String(hour + 1).padStart(2, "0")}:00`,
        court: 1,
      },
    ],
    totalPrice: 1000,
    status: "confirmed",
    paymentIntentId,
  });
}

function cancelRequest(bookingId, token) {
  return makeRequest("http://test/api/bookings", {
    method: "PUT",
    headers: token ? authHeader(token) : {},
    body: { id: String(bookingId), status: "cancelled" },
  });
}

describe("GET /api/bookings", () => {
  it("rejects an unauthenticated request (booking records are private)", async () => {
    await seedBooking({ playerId: "player-1" });
    const res = await GET(makeRequest("http://test/api/bookings?playerId=player-1"));
    expect(res.status).toBe(401);
  });

  it("rejects an empty query (no dumping every booking in the system)", async () => {
    await seedUser("player-1", "player");
    const res = await GET(makeRequest("http://test/api/bookings", { headers: authHeader("token-player-1") }));
    expect(res.status).toBe(400);
  });

  it("returns the caller's own bookings", async () => {
    await seedUser("player-1", "player");
    await seedBooking({ playerId: "player-1" });
    await seedBooking({ playerId: "player-2" });
    const res = await GET(
      makeRequest("http://test/api/bookings?playerId=player-1", { headers: authHeader("token-player-1") })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].playerId).toBe("player-1");
  });

  it("refuses another player's bookings", async () => {
    await seedUser("player-2", "player");
    await seedBooking({ playerId: "player-1" });
    const res = await GET(
      makeRequest("http://test/api/bookings?playerId=player-1", { headers: authHeader("token-player-2") })
    );
    expect(res.status).toBe(403);
  });

  it("refuses another owner's bookings (which include player emails)", async () => {
    await seedUser("owner-2", "owner");
    await seedBooking({ ownerId: "owner-1" });
    const res = await GET(
      makeRequest("http://test/api/bookings?ownerId=owner-1", { headers: authHeader("token-owner-2") })
    );
    expect(res.status).toBe(403);
  });

  it("refuses a ground's bookings to anyone but its owner", async () => {
    await seedUser("player-2", "player");
    await seedUser("owner-1", "owner");
    const ground = await Ground.create({
      ownerId: "owner-1",
      name: "G",
      address: "Lahore",
      pricePerHour: 1000,
      sportType: "Futsal",
    });
    await seedBooking({ groundId: ground._id });

    const asStranger = await GET(
      makeRequest(`http://test/api/bookings?groundId=${ground._id}`, { headers: authHeader("token-player-2") })
    );
    expect(asStranger.status).toBe(403);

    const asOwner = await GET(
      makeRequest(`http://test/api/bookings?groundId=${ground._id}`, { headers: authHeader("token-owner-1") })
    );
    expect(asOwner.status).toBe(200);
    expect(await asOwner.json()).toHaveLength(1);
  });
});

describe("GET /api/bookings/occupied", () => {
  it("is public but exposes only slot times -- no player, price or payment data", async () => {
    const groundId = new mongoose.Types.ObjectId();
    const booking = await seedBooking({ groundId, paymentIntentId: "pi_secret" });
    const res = await GET_OCCUPIED(
      makeRequest(`http://test/api/bookings/occupied?groundId=${groundId}&date=${booking.date}`)
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveLength(1);
    expect(data[0].slots).toEqual([
      { startTime: booking.slots[0].startTime, endTime: booking.slots[0].endTime, court: 1 },
    ]);
    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain("player-1");
    expect(serialized).not.toContain("pi_secret");
    expect(serialized).not.toContain("totalPrice");
  });
});

describe("PUT /api/bookings (cancel)", () => {
  it("rejects an unauthenticated request", async () => {
    const booking = await seedBooking();
    const res = await PUT(cancelRequest(booking._id));
    expect(res.status).toBe(401);
  });

  it("rejects cancellation by someone who is not the player, the owner, or an admin", async () => {
    await seedUser("player-2", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1" });
    const res = await PUT(cancelRequest(booking._id, "token-player-2"));
    expect(res.status).toBe(403);

    const stillConfirmed = await Booking.findById(booking._id).lean();
    expect(stillConfirmed.status).toBe("confirmed");
  });

  it("allows the booking's own player to cancel it", async () => {
    await seedUser("player-1", "player");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 48 });
    const res = await PUT(cancelRequest(booking._id, "token-player-1"));
    expect(res.status).toBe(200);

    const updated = await Booking.findById(booking._id).lean();
    expect(updated.status).toBe("cancelled");
    expect(updated.cancelledBy).toBe("player-1");
  });

  it("fully refunds a paid booking, reversing the owner transfer and platform fee", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await seedUser("player-1", "player");
    const booking = await seedBooking({ paymentIntentId: "pi_paid_1" });

    const res = await PUT(cancelRequest(booking._id, "token-player-1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.refund?.id).toBe("re_for_pi_paid_1");
    expect(body.message).toMatch(/refund/i);

    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    const [params, options] = stripe.refunds.create.mock.calls[0];
    expect(params).toMatchObject({
      payment_intent: "pi_paid_1",
      reverse_transfer: true,
      refund_application_fee: true,
    });
    expect(options.idempotencyKey).toBe(`cancel-refund-${booking._id}`);

    const updated = await Booking.findById(booking._id).lean();
    expect(updated.status).toBe("cancelled");
    expect(updated.refundId).toBe("re_for_pi_paid_1");
  });

  it("does not cancel the booking when the refund fails", async () => {
    const stripe = makeFakeStripe();
    stripe.refunds.create.mockRejectedValueOnce(new Error("Stripe is down"));
    __setStripeClientForTests(stripe);
    await seedUser("player-1", "player");
    const booking = await seedBooking({ paymentIntentId: "pi_paid_2" });

    const res = await PUT(cancelRequest(booking._id, "token-player-1"));
    expect(res.status).toBe(502);
    const unchanged = await Booking.findById(booking._id).lean();
    expect(unchanged.status).toBe("confirmed");
  });

  it("refuses to cancel (and refund) the same booking twice", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await seedUser("player-1", "player");
    const booking = await seedBooking({ paymentIntentId: "pi_paid_3" });

    expect((await PUT(cancelRequest(booking._id, "token-player-1"))).status).toBe(200);
    expect((await PUT(cancelRequest(booking._id, "token-player-1"))).status).toBe(409);
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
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
    const res = await PUT(cancelRequest(booking._id, "token-player-1"));
    expect(res.status).toBe(400);
  });

  it("allows an admin to cancel any booking", async () => {
    await seedUser("admin-1", "admin");
    const booking = await seedBooking({ playerId: "player-1", ownerId: "owner-1", hoursFromNow: 48 });
    const res = await PUT(cancelRequest(booking._id, "token-admin-1"));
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

  it("does not let the booking's own player erase a payment record", async () => {
    await seedUser("player-1", "player");
    const booking = await seedBooking({ playerId: "player-1", paymentIntentId: "pi_keep" });
    const res = await DELETE(
      makeRequest(`http://test/api/bookings?id=${booking._id}`, {
        method: "DELETE",
        headers: authHeader("token-player-1"),
      })
    );
    expect(res.status).toBe(403);
    expect(await Booking.findById(booking._id)).not.toBeNull();
  });

  it("does not let an admin delete a paid booking that hasn't been cancelled", async () => {
    await seedUser("admin-1", "admin");
    const booking = await seedBooking({ paymentIntentId: "pi_keep_2" });
    const res = await DELETE(
      makeRequest(`http://test/api/bookings?id=${booking._id}`, {
        method: "DELETE",
        headers: authHeader("token-admin-1"),
      })
    );
    expect(res.status).toBe(409);
  });
});
