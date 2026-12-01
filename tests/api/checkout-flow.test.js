import { describe, it, expect, vi, beforeEach } from "vitest";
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

const { POST: HOLD } = await import("@/app/api/reservations/hold/route");
const { POST: CREATE_CHECKOUT } = await import("@/app/api/stripe/create-checkout-session/route");
const { releaseExpiredCheckout } = await import("@/lib/booking/checkout-orders");
const User = (await import("@/models/User")).default;
const Ground = (await import("@/models/Ground")).default;
const Reservation = (await import("@/models/Reservation")).default;
const CheckoutOrder = (await import("@/models/CheckoutOrder")).default;
const { __setStripeClientForTests } = await import("@/lib/stripe");
const { getLocalDateString, addDaysToYMD } = await import("@/lib/booking-datetime");

const tomorrow = () => addDaysToYMD(getLocalDateString(), 1);

let ground;

beforeEach(async () => {
  await User.create({ uid: "player-1", email: "player1@test.com", role: "player", name: "Player One" });
  await User.create({ uid: "player-2", email: "player2@test.com", role: "player", name: "Player Two" });
  await User.create({
    uid: "owner-1",
    email: "owner1@test.com",
    role: "owner",
    name: "Owner",
    stripeAccountId: "acct_owner_1",
  });
  ground = await Ground.create({
    ownerId: "owner-1",
    name: "Test Arena",
    address: "1 Test St, Lahore",
    pricePerHour: 5000,
    numberOfCourts: 2,
    sportType: "Futsal",
    isActive: true,
  });
});

function hold(token, body) {
  return HOLD(
    makeRequest("http://test/api/reservations/hold", { method: "POST", headers: authHeader(token), body })
  );
}

function checkout(token, body) {
  return CREATE_CHECKOUT(
    makeRequest("http://test/api/stripe/create-checkout-session", {
      method: "POST",
      headers: authHeader(token),
      body,
    })
  );
}

describe("POST /api/reservations/hold", () => {
  it("rejects crafted slot times used to underpay", async () => {
    const res = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [
        { startTime: "00:00", endTime: "23:00", court: 1 },
        { startTime: "23:00", endTime: "00:01", court: 2 },
      ],
    });
    expect(res.status).toBe(400);
    expect(await Reservation.countDocuments()).toBe(0);
  });

  it("rejects courts the ground doesn't have", async () => {
    const res = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [{ startTime: "10:00", endTime: "11:00", court: 7 }],
    });
    expect(res.status).toBe(400);
  });

  it("refuses holds on grounds that haven't been approved", async () => {
    await Ground.updateOne({ _id: ground._id }, { isActive: false });
    const res = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
    });
    expect(res.status).toBe(404);
  });

  it("keeps one active selection per player", async () => {
    const first = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
    });
    expect(first.status).toBe(200);
    const second = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [{ startTime: "15:00", endTime: "16:00", court: 2 }],
    });
    expect(second.status).toBe(200);

    const holds = await Reservation.find({ playerId: "player-1" }).lean();
    expect(holds).toHaveLength(1);
    expect(holds[0].startTime).toBe("15:00");
  });
});

describe("POST /api/stripe/create-checkout-session", () => {
  async function holdTwoSlots() {
    const res = await hold("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      slots: [
        { startTime: "10:00", endTime: "11:00", court: 1 },
        { startTime: "11:00", endTime: "12:00", court: 1 },
      ],
    });
    expect(res.status).toBe(200);
    return (await res.json()).reservationGroupId;
  }

  it("charges the server-side price for the held slots, ignoring client prices", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const reservationGroupId = await holdTwoSlots();

    const res = await checkout("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      reservationGroupId,
      items: [
        { startTime: "10:00", endTime: "11:00", court: 1, pricePerHour: 1 },
        { startTime: "11:00", endTime: "12:00", court: 1, pricePerHour: 1 },
      ],
      meta: { playerName: "Player One", playerEmail: "player1@test.com", specialRequests: "x".repeat(500) },
    });
    expect(res.status).toBe(200);

    const params = stripe.checkout.sessions.create.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(2 * 5000 * 100); // paisa
    expect(params.payment_intent_data.application_fee_amount).toBe(100000);
    expect(params.payment_intent_data.transfer_data.destination).toBe("acct_owner_1");

    // Small metadata (Stripe caps each value at 500 chars) -- details live on the order.
    for (const value of Object.values(params.metadata)) {
      expect(String(value).length).toBeLessThanOrEqual(500);
    }
    const order = await CheckoutOrder.findById(params.metadata.checkoutOrderId).lean();
    expect(order.items).toHaveLength(2);
    expect(order.meta.specialRequests).toHaveLength(500);
    expect(order.stripeSessionId).toBe("cs_fake_1");

    // The session can't outlive the hold: expires in >= 30 min, holds kept until after that.
    const nowSec = Date.now() / 1000;
    expect(params.expires_at).toBeGreaterThanOrEqual(nowSec + 30 * 60);
    const holds = await Reservation.find({ reservationGroupId }).lean();
    for (const h of holds) {
      expect(new Date(h.expiresAt).getTime() / 1000).toBeGreaterThan(params.expires_at);
    }
  });

  it("rejects a cart that doesn't match what is held", async () => {
    __setStripeClientForTests(makeFakeStripe());
    const reservationGroupId = await holdTwoSlots();
    const res = await checkout("token-player-1", {
      groundId: String(ground._id),
      date: tomorrow(),
      reservationGroupId,
      items: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
    });
    expect(res.status).toBe(409);
  });

  it("refuses to check out someone else's hold", async () => {
    __setStripeClientForTests(makeFakeStripe());
    const reservationGroupId = await holdTwoSlots();
    const res = await checkout("token-player-2", {
      groundId: String(ground._id),
      date: tomorrow(),
      reservationGroupId,
    });
    expect(res.status).toBe(409);
  });

  it.each([
    [
      "the owner's saved account doesn't exist in this Stripe mode",
      (stripe) =>
        stripe.accounts.retrieve.mockRejectedValue(
          Object.assign(new Error("No such account"), { code: "account_invalid", statusCode: 403 })
        ),
    ],
    [
      "the owner hasn't finished Stripe onboarding",
      (stripe) =>
        stripe.accounts.retrieve.mockResolvedValue({ id: "acct_owner_1", charges_enabled: false, capabilities: { transfers: "inactive" } }),
    ],
  ])("refuses checkout with a clear message when %s", async (_case, setup) => {
    const stripe = makeFakeStripe();
    setup(stripe);
    __setStripeClientForTests(stripe);
    const reservationGroupId = await holdTwoSlots();

    const res = await checkout("token-player-1", { groundId: String(ground._id), date: tomorrow(), reservationGroupId });
    expect(res.status).toBe(409);
    expect((await res.json()).message).toMatch(/can't accept online payments yet/);
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(await CheckoutOrder.countDocuments({ reservationGroupId })).toBe(0);
  });

  it("refuses checkout when the owner has no Stripe account at all", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await User.updateOne({ uid: "owner-1" }, { $unset: { stripeAccountId: 1 } });
    const reservationGroupId = await holdTwoSlots();

    const res = await checkout("token-player-1", { groundId: String(ground._id), date: tomorrow(), reservationGroupId });
    expect(res.status).toBe(409);
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("expires the previous session when the player checks out the same selection again", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const reservationGroupId = await holdTwoSlots();
    const body = { groundId: String(ground._id), date: tomorrow(), reservationGroupId };

    expect((await checkout("token-player-1", body)).status).toBe(200);
    expect((await checkout("token-player-1", body)).status).toBe(200);

    expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith("cs_fake_1");
    const statuses = (await CheckoutOrder.find({ reservationGroupId }).sort({ _id: 1 }).lean()).map(
      (o) => o.status
    );
    expect(statuses).toEqual(["superseded", "open"]);
  });

  it("releases the held slots when Stripe reports the session expired", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const reservationGroupId = await holdTwoSlots();
    await checkout("token-player-1", { groundId: String(ground._id), date: tomorrow(), reservationGroupId });
    const { metadata } = stripe.checkout.sessions.create.mock.calls[0][0];

    const { released } = await releaseExpiredCheckout({ id: "cs_fake_1", metadata });
    expect(released).toBe(2);
    expect(await Reservation.countDocuments({ reservationGroupId })).toBe(0);
    expect((await CheckoutOrder.findById(metadata.checkoutOrderId).lean()).status).toBe("expired");
  });
});
