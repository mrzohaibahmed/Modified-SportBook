import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { decodeTestToken, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

const { syncRefundFromStripe } = await import("@/lib/booking/refund-sync");
const { PUT: GROUNDS_PUT } = await import("@/app/api/grounds/route");
const { PATCH: ADMIN_USER_PATCH } = await import("@/app/api/admin/users/[id]/route");
const { GET: GET_USER, DELETE: DELETE_USER } = await import("@/app/api/users/[uid]/route");
const { GET: BATCH_PRICING } = await import("@/app/api/pricing/grounds/route");
const { GET: OVERVIEW } = await import("@/app/api/admin/overview/route");
const User = (await import("@/models/User")).default;
const Ground = (await import("@/models/Ground")).default;
const Booking = (await import("@/models/Booking")).default;
const { getLocalDateString, addDaysToYMD } = await import("@/lib/booking-datetime");

function booking(overrides = {}) {
  return Booking.create({
    playerId: "player-1",
    ownerId: "owner-1",
    groundId: new mongoose.Types.ObjectId(),
    groundName: "G",
    date: addDaysToYMD(getLocalDateString(), 3),
    slots: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
    totalPrice: 1000,
    status: "confirmed",
    ...overrides,
  });
}

beforeEach(async () => {
  await User.create({ uid: "player-1", email: "player1@test.com", role: "player", name: "Player One" });
  await User.create({ uid: "owner-1", email: "owner1@test.com", role: "owner", name: "Owner One" });
  await User.create({ uid: "admin-1", email: "admin1@test.com", role: "admin", name: "Admin" });
});

describe("refunds made in the Stripe dashboard (charge.refunded)", () => {
  it("a full refund cancels the booking and frees the slot", async () => {
    const b = await booking({ paymentIntentId: "pi_dash_1" });
    await syncRefundFromStripe({ payment_intent: "pi_dash_1", amount: 100000, amount_refunded: 100000, refunded: true });
    const updated = await Booking.findById(b._id).lean();
    expect(updated.status).toBe("cancelled");
    expect(updated.refundAmount).toBe(1000);
  });

  it("a partial refund is recorded but keeps the booking", async () => {
    const b = await booking({ paymentIntentId: "pi_dash_2" });
    await syncRefundFromStripe({ payment_intent: "pi_dash_2", amount: 100000, amount_refunded: 20000, refunded: false });
    const updated = await Booking.findById(b._id).lean();
    expect(updated.status).toBe("confirmed");
    expect(updated.refundStatus).toBe("partial");
    expect(updated.refundAmount).toBe(200);
  });
});

describe("approved grounds go back to review when verified details change", () => {
  let ground;
  beforeEach(async () => {
    ground = await Ground.create({
      ownerId: "owner-1",
      name: "Arena",
      address: "Gulberg, Lahore",
      pricePerHour: 2000,
      sportType: "Futsal",
      isActive: true,
    });
  });

  const put = (body) =>
    GROUNDS_PUT(
      makeRequest("http://test/api/grounds", {
        method: "PUT",
        headers: authHeader("token-owner-1"),
        body: { id: String(ground._id), ...body },
      })
    );

  it("changing the address hides the ground until an admin re-approves it", async () => {
    const res = await put({ address: "DHA Phase 5, Lahore" });
    expect((await res.json()).needsReReview).toBe(true);
    expect((await Ground.findById(ground._id).lean()).isActive).toBe(false);
  });

  it("changing only the price keeps it live", async () => {
    const res = await put({ pricePerHour: 2500, address: "Gulberg, Lahore" });
    expect((await res.json()).needsReReview).toBe(false);
    expect((await Ground.findById(ground._id).lean()).isActive).toBe(true);
  });
});

describe("admins can suspend accounts", () => {
  const patch = (id, body, token = "token-admin-1") =>
    ADMIN_USER_PATCH(
      makeRequest(`http://test/api/admin/users/${id}`, { method: "PATCH", headers: authHeader(token), body }),
      { params: { id: String(id) } }
    );
  const getOwnProfile = () =>
    GET_USER(makeRequest("http://test/api/users/player-1", { headers: authHeader("token-player-1") }), {
      params: { uid: "player-1" },
    });

  it("a suspended user is blocked immediately, and can be reactivated", async () => {
    const player = await User.findOne({ uid: "player-1" }).lean();
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect((await patch(player._id, { suspended: true, reason: "abuse" })).status).toBe(200);
    expect((await getOwnProfile()).status).toBe(403);

    expect((await patch(player._id, { suspended: false })).status).toBe(200);
    expect((await getOwnProfile()).status).toBe(200);
  });

  it("only admins can suspend, and admins can't be suspended", async () => {
    const player = await User.findOne({ uid: "player-1" }).lean();
    const admin = await User.findOne({ uid: "admin-1" }).lean();
    expect((await patch(player._id, { suspended: true }, "token-owner-1")).status).toBe(403);
    expect((await patch(admin._id, { suspended: true })).status).toBe(400);
  });
});

describe("account deletion", () => {
  const del = () =>
    DELETE_USER(
      makeRequest("http://test/api/users/player-1", { method: "DELETE", headers: authHeader("token-player-1") }),
      { params: { uid: "player-1" } }
    );

  it("is refused while the player has upcoming bookings", async () => {
    await booking();
    expect((await del()).status).toBe(409);
  });

  it("erases personal data but keeps booking records", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const past = await booking({ date: "2025-01-01", status: "completed" });
    expect((await del()).status).toBe(200);

    const user = await User.findOne({ uid: "player-1" }).lean();
    expect(user.name).toBe("Deleted user");
    expect(user.email).not.toContain("player1");
    expect(user.deletedAt).toBeTruthy();
    expect(await Booking.findById(past._id)).not.toBeNull();
  });
});

describe("GET /api/pricing/grounds (one request for many grounds)", () => {
  it("returns base prices, and dynamic prices for owners who enabled them", async () => {
    await User.create({ uid: "owner-dyn", email: "dyn@test.com", role: "owner", dynamicPricingEnabled: true });
    const flat = await Ground.create({ ownerId: "owner-1", name: "Flat", address: "Lahore", pricePerHour: 1000, sportType: "Futsal" });
    const dyn = await Ground.create({ ownerId: "owner-dyn", name: "Dyn", address: "Lahore", pricePerHour: 1000, sportType: "Futsal" });
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = await BATCH_PRICING(makeRequest(`http://test/api/pricing/grounds?ids=${flat._id},${dyn._id},bogus`));
    const { prices } = await res.json();
    expect(prices[String(flat._id)]).toEqual({ isDynamic: false, basePrice: 1000, pricePerHour: 1000 });
    expect(prices[String(dyn._id)].isDynamic).toBe(true);
    expect(typeof prices[String(dyn._id)].pricePerHour).toBe("number");
  });
});

describe("admin revenue counts money actually kept", () => {
  it("subtracts refunds; unrefunded cancellations still count", async () => {
    await booking({ totalPrice: 1000 });
    await booking({ totalPrice: 500, status: "cancelled", refundAmount: 500 });
    await booking({ totalPrice: 300, status: "cancelled" });
    const res = await OVERVIEW(makeRequest("http://test/api/admin/overview", { headers: authHeader("token-admin-1") }));
    expect((await res.json()).totalRevenue).toBe(1300);
  });
});
