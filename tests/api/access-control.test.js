// Regression tests for the unauthenticated / IDOR endpoints found in the
// production-readiness audit.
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

const { POST: LOGIN_LINK } = await import("@/app/api/stripe/connect/login-link/route");
const { POST: ONBOARDING_LINK } = await import("@/app/api/stripe/connect/onboarding-link/route");
const { GET: CONNECT_STATUS } = await import("@/app/api/stripe/connect/status/route");
const { POST: DYNAMIC_PRICING } = await import("@/app/api/owners/dynamic-pricing/route");
const { GET: GROUNDS_GET, PUT: GROUNDS_PUT } = await import("@/app/api/grounds/route");
const { POST: CHATBOT } = await import("@/app/api/chatbot/route");
const { GET: ACTIVE_RESERVATIONS } = await import("@/app/api/reservations/active/route");
const User = (await import("@/models/User")).default;
const Ground = (await import("@/models/Ground")).default;
const Booking = (await import("@/models/Booking")).default;
const Reservation = (await import("@/models/Reservation")).default;
const { __setStripeClientForTests } = await import("@/lib/stripe");
const { getLocalDateString, addDaysToYMD } = await import("@/lib/booking-datetime");

beforeEach(async () => {
  await User.create({ uid: "player-1", email: "player1@test.com", role: "player", name: "Player One" });
  await User.create({ uid: "admin-1", email: "admin1@test.com", role: "admin", name: "Admin" });
  await User.create({ uid: "owner-1", email: "owner1@test.com", role: "owner", stripeAccountId: "acct_owner_1" });
  await User.create({ uid: "owner-2", email: "owner2@test.com", role: "owner", stripeAccountId: "acct_owner_2" });
});

describe("Stripe Connect routes act only on the caller's own account", () => {
  it.each([
    ["login-link", () => LOGIN_LINK],
    ["onboarding-link", () => ONBOARDING_LINK],
  ])("%s: unauthenticated -> 401, player -> 403", async (_name, getHandler) => {
    __setStripeClientForTests(makeFakeStripe());
    const handler = getHandler();
    const anon = await handler(
      makeRequest("http://test/x", { method: "POST", body: { uid: "owner-2" } })
    );
    expect(anon.status).toBe(401);
    const player = await handler(
      makeRequest("http://test/x", { method: "POST", headers: authHeader("token-player-1"), body: { uid: "owner-2" } })
    );
    expect(player.status).toBe(403);
  });

  it("login-link ignores a uid in the body and uses the caller's account", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const res = await LOGIN_LINK(
      makeRequest("http://test/x", { method: "POST", headers: authHeader("token-owner-1"), body: { uid: "owner-2" } })
    );
    expect(res.status).toBe(200);
    expect(stripe.accounts.createLoginLink).toHaveBeenCalledWith("acct_owner_1");
  });

  it("onboarding-link ignores a uid in the body and uses the caller's account", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const res = await ONBOARDING_LINK(
      makeRequest("http://test/x", { method: "POST", headers: authHeader("token-owner-1"), body: { uid: "owner-2" } })
    );
    expect(res.status).toBe(200);
    expect(stripe.accountLinks.create.mock.calls[0][0].account).toBe("acct_owner_1");
  });

  it("status ignores ?uid= and reports the caller's account", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    const res = await CONNECT_STATUS(
      makeRequest("http://test/x?uid=owner-2", { headers: authHeader("token-owner-1") })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.stripeAccountId).toBe("acct_owner_1");
    expect(body.paymentsReady).toBe(true);
  });
});

describe("Owners can always set up payouts", () => {
  const missingAccount = () =>
    Object.assign(new Error("No such account"), { code: "account_invalid", statusCode: 403 });
  const onboard = (token) =>
    ONBOARDING_LINK(makeRequest("http://test/x", { method: "POST", headers: authHeader(token), body: {} }));

  it("creates and saves a Stripe account for an owner who has none", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await User.updateOne({ uid: "owner-1" }, { $unset: { stripeAccountId: 1 } });

    const res = await onboard("token-owner-1");
    expect(res.status).toBe(200);
    expect(stripe.accounts.create).toHaveBeenCalledTimes(1);
    expect(stripe.accounts.create.mock.calls[0][0]).toMatchObject({ type: "express", email: "owner1@test.com" });
    expect(stripe.accountLinks.create.mock.calls[0][0].account).toBe("acct_new_1");
    expect((await User.findOne({ uid: "owner-1" }).lean()).stripeAccountId).toBe("acct_new_1");
  });

  it("replaces a saved account that doesn't exist in this Stripe mode (e.g. test -> live)", async () => {
    const stripe = makeFakeStripe();
    stripe.accounts.retrieve.mockRejectedValue(missingAccount());
    __setStripeClientForTests(stripe);

    const res = await onboard("token-owner-1");
    expect(res.status).toBe(200);
    expect((await User.findOne({ uid: "owner-1" }).lean()).stripeAccountId).toBe("acct_new_1");
  });

  it("keeps the existing account when it is valid", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    expect((await onboard("token-owner-1")).status).toBe(200);
    expect(stripe.accounts.create).not.toHaveBeenCalled();
    expect((await User.findOne({ uid: "owner-1" }).lean()).stripeAccountId).toBe("acct_owner_1");
  });

  it("never replaces the account on a temporary Stripe error", async () => {
    const stripe = makeFakeStripe();
    stripe.accounts.retrieve.mockRejectedValue(
      Object.assign(new Error("connection reset"), { type: "StripeConnectionError" })
    );
    __setStripeClientForTests(stripe);

    const res = await onboard("token-owner-1");
    expect(res.status).toBe(500);
    expect(stripe.accounts.create).not.toHaveBeenCalled();
    expect((await User.findOne({ uid: "owner-1" }).lean()).stripeAccountId).toBe("acct_owner_1");
  });

  it("status reports no account (so the dashboard offers setup) when the saved one doesn't exist", async () => {
    const stripe = makeFakeStripe();
    stripe.accounts.retrieve.mockRejectedValue(missingAccount());
    __setStripeClientForTests(stripe);
    const res = await CONNECT_STATUS(makeRequest("http://test/x", { headers: authHeader("token-owner-1") }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ hasAccount: false, paymentsReady: false });
  });
});

describe("POST /api/owners/dynamic-pricing", () => {
  it("requires an owner and only changes the caller's own setting", async () => {
    const anon = await DYNAMIC_PRICING(
      makeRequest("http://test/x", { method: "POST", body: { uid: "owner-2", enabled: true } })
    );
    expect(anon.status).toBe(401);

    const res = await DYNAMIC_PRICING(
      makeRequest("http://test/x", {
        method: "POST",
        headers: authHeader("token-owner-1"),
        body: { uid: "owner-2", enabled: true },
      })
    );
    expect(res.status).toBe(200);
    expect((await User.findOne({ uid: "owner-1" }).lean()).dynamicPricingEnabled).toBe(true);
    expect((await User.findOne({ uid: "owner-2" }).lean()).dynamicPricingEnabled).toBe(false);
  });
});

describe("/api/grounds visibility and approval", () => {
  let active;
  let pending;

  beforeEach(async () => {
    const base = {
      ownerId: "owner-1",
      address: "1 Test St, Lahore",
      pricePerHour: 1000,
      sportType: "Futsal",
      images: ["img-1", "img-2"],
      businessRegistrationCertificate: "SECRET-CERT",
      utilityBillCopy: "SECRET-BILL",
    };
    active = await Ground.create({ ...base, name: "Approved Arena", isActive: true });
    pending = await Ground.create({ ...base, name: "Pending Arena", isActive: false });
  });

  it("public listing: approved grounds only, no verification documents, first photo only", async () => {
    const res = await GROUNDS_GET(makeRequest("http://test/api/grounds"));
    const data = await res.json();
    expect(data.map((g) => g.name)).toEqual(["Approved Arena"]);
    expect(data[0].images).toEqual(["img-1"]);
    expect(JSON.stringify(data)).not.toMatch(/SECRET-/);
  });

  it("public ground page: pending grounds are hidden and documents are stripped", async () => {
    const hidden = await GROUNDS_GET(makeRequest(`http://test/api/grounds?id=${pending._id}`));
    expect(hidden.status).toBe(404);

    const shown = await GROUNDS_GET(makeRequest(`http://test/api/grounds?id=${active._id}`));
    expect(shown.status).toBe(200);
    expect(JSON.stringify(await shown.json())).not.toMatch(/SECRET-/);
  });

  it("the ground's owner still sees their pending grounds and documents", async () => {
    const res = await GROUNDS_GET(
      makeRequest("http://test/api/grounds?ownerId=owner-1", { headers: authHeader("token-owner-1") })
    );
    const data = await res.json();
    expect(data).toHaveLength(2);
    expect(data.every((g) => g.businessRegistrationCertificate === "SECRET-CERT")).toBe(true);

    const asOtherOwner = await GROUNDS_GET(
      makeRequest("http://test/api/grounds?ownerId=owner-1", { headers: authHeader("token-owner-2") })
    );
    const otherData = await asOtherOwner.json();
    expect(otherData.map((g) => g.name)).toEqual(["Approved Arena"]);
    expect(JSON.stringify(otherData)).not.toMatch(/SECRET-/);
  });

  it("an owner cannot approve their own ground", async () => {
    const res = await GROUNDS_PUT(
      makeRequest("http://test/api/grounds", {
        method: "PUT",
        headers: authHeader("token-owner-1"),
        body: { id: String(pending._id), isActive: true },
      })
    );
    expect(res.status).toBe(200);
    expect((await Ground.findById(pending._id).lean()).isActive).toBe(false);
  });

  it("an admin can approve a ground", async () => {
    const res = await GROUNDS_PUT(
      makeRequest("http://test/api/grounds", {
        method: "PUT",
        headers: authHeader("token-admin-1"),
        body: { id: String(pending._id), isActive: true },
      })
    );
    expect(res.status).toBe(200);
    expect((await Ground.findById(pending._id).lean()).isActive).toBe(true);
  });
});

describe("POST /api/chatbot", () => {
  it("never answers 'my bookings' for a userId supplied in the body", async () => {
    await Booking.create({
      playerId: "player-1",
      ownerId: "owner-1",
      groundId: (await Ground.create({
        ownerId: "owner-1",
        name: "Secret Arena",
        address: "Lahore",
        pricePerHour: 1000,
        sportType: "Futsal",
        isActive: true,
      }))._id,
      groundName: "Secret Arena",
      date: addDaysToYMD(getLocalDateString(), 2),
      slots: [{ startTime: "10:00", endTime: "11:00", court: 1 }],
      totalPrice: 1000,
      status: "confirmed",
    });

    const ask = (headers) =>
      CHATBOT(
        makeRequest("http://test/api/chatbot", {
          method: "POST",
          headers,
          body: { message: "show my bookings", userId: "player-1" },
        })
      );

    const anon = await (await ask({})).json();
    expect(JSON.stringify(anon)).not.toContain("Secret Arena");

    const owner = await (await ask(authHeader("token-player-1"))).json();
    expect(JSON.stringify(owner)).toContain("Secret Arena");
  });
});

describe("GET /api/reservations/active", () => {
  it("does not reveal other players' ids, but marks the caller's own holds", async () => {
    const ground = await Ground.create({
      ownerId: "owner-1",
      name: "G",
      address: "Lahore",
      pricePerHour: 1000,
      sportType: "Futsal",
      isActive: true,
    });
    const date = addDaysToYMD(getLocalDateString(), 1);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await Reservation.create([
      { reservationGroupId: "g-mine", playerId: "player-1", groundId: ground._id, date, startTime: "10:00", endTime: "11:00", court: 1, expiresAt },
      { reservationGroupId: "g-other", playerId: "player-9", groundId: ground._id, date, startTime: "11:00", endTime: "12:00", court: 1, expiresAt },
    ]);

    const anon = await (await ACTIVE_RESERVATIONS(
      makeRequest(`http://test/api/reservations/active?groundId=${ground._id}&date=${date}`)
    )).json();
    expect(anon.reservations).toHaveLength(2);
    expect(JSON.stringify(anon)).not.toMatch(/player-|g-other|g-mine/);

    const mine = await (await ACTIVE_RESERVATIONS(
      makeRequest(`http://test/api/reservations/active?groundId=${ground._id}&date=${date}`, {
        headers: authHeader("token-player-1"),
      })
    )).json();
    const own = mine.reservations.find((r) => r.startTime === "10:00");
    const other = mine.reservations.find((r) => r.startTime === "11:00");
    expect(own.playerId).toBe("player-1");
    expect(other.playerId).toBeUndefined();
  });
});
