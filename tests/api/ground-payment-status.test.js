// The ground page asks whether a ground can be booked online (its owner's
// Stripe account can receive payments) before the player picks slots.
import { describe, it, expect, beforeEach } from "vitest";
import { makeRequest } from "../helpers/request";
import { makeFakeStripe } from "../helpers/fake-stripe";

const { GET } = await import("@/app/api/grounds/payment-status/route");
const User = (await import("@/models/User")).default;
const Ground = (await import("@/models/Ground")).default;
const { __setStripeClientForTests } = await import("@/lib/stripe");
const { __clearPaymentsReadyCacheForTests } = await import("@/lib/stripe-connect");

let ground;

beforeEach(async () => {
  __clearPaymentsReadyCacheForTests();
  await User.create({ uid: "owner-1", email: "owner1@test.com", role: "owner", stripeAccountId: "acct_owner_1" });
  ground = await Ground.create({
    ownerId: "owner-1",
    name: "Test Arena",
    address: "1 Test St, Lahore",
    pricePerHour: 5000,
    numberOfCourts: 1,
    sportType: "Futsal",
    isActive: true,
  });
});

const status = (groundId) =>
  GET(makeRequest(`http://test/api/grounds/payment-status?groundId=${groundId}`));

describe("GET /api/grounds/payment-status", () => {
  it("is true when the owner's account can receive payments, and only exposes that boolean", async () => {
    __setStripeClientForTests(makeFakeStripe());
    const res = await status(ground._id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ acceptsOnlinePayments: true });
  });

  it("is false when the owner has no Stripe account", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await User.updateOne({ uid: "owner-1" }, { $unset: { stripeAccountId: 1 } });
    expect(await (await status(ground._id)).json()).toEqual({ acceptsOnlinePayments: false });
    expect(stripe.accounts.retrieve).not.toHaveBeenCalled();
  });

  it("is false when the saved account doesn't exist in this Stripe mode or onboarding is unfinished", async () => {
    const stripe = makeFakeStripe();
    stripe.accounts.retrieve.mockRejectedValueOnce(Object.assign(new Error("No such account"), { code: "account_invalid" }));
    __setStripeClientForTests(stripe);
    expect((await (await status(ground._id)).json()).acceptsOnlinePayments).toBe(false);

    __clearPaymentsReadyCacheForTests();
    stripe.accounts.retrieve.mockResolvedValueOnce({ id: "acct_owner_1", capabilities: { transfers: "pending" } });
    expect((await (await status(ground._id)).json()).acceptsOnlinePayments).toBe(false);
  });

  it("is null (unknown, don't block) when Stripe can't be reached", async () => {
    const stripe = makeFakeStripe();
    stripe.accounts.retrieve.mockRejectedValue(Object.assign(new Error("timeout"), { type: "StripeConnectionError" }));
    __setStripeClientForTests(stripe);
    expect(await (await status(ground._id)).json()).toEqual({ acceptsOnlinePayments: null });
  });

  it("caches the answer so page views don't each call Stripe", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await status(ground._id);
    await status(ground._id);
    expect(stripe.accounts.retrieve).toHaveBeenCalledTimes(1);
  });

  it("answers for many grounds at once, with one Stripe check per owner", async () => {
    const stripe = makeFakeStripe();
    __setStripeClientForTests(stripe);
    await User.create({ uid: "owner-2", email: "owner2@test.com", role: "owner" }); // no Stripe account
    const base = { address: "2 Test St, Lahore", pricePerHour: 3000, numberOfCourts: 1, sportType: "Padel", isActive: true };
    const second = await Ground.create({ ...base, ownerId: "owner-1", name: "Second Arena" });
    const other = await Ground.create({ ...base, ownerId: "owner-2", name: "Other Arena" });
    const pending = await Ground.create({ ...base, ownerId: "owner-1", name: "Pending", isActive: false });

    const ids = [ground._id, second._id, other._id, pending._id, "junk"].join(",");
    const res = await GET(makeRequest(`http://test/api/grounds/payment-status?ids=${ids}`));
    expect(res.status).toBe(200);
    expect((await res.json()).statuses).toEqual({
      [String(ground._id)]: true,
      [String(second._id)]: true,
      [String(other._id)]: false,
    });
    expect(stripe.accounts.retrieve).toHaveBeenCalledTimes(1);
  });

  it("404s for unknown or unapproved grounds", async () => {
    __setStripeClientForTests(makeFakeStripe());
    expect((await status("not-an-id")).status).toBe(404);
    await Ground.updateOne({ _id: ground._id }, { $set: { isActive: false } });
    expect((await status(ground._id)).status).toBe(404);
  });
});
