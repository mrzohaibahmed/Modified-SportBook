import { describe, it, expect, vi } from "vitest";
import Stripe from "stripe";
import { makeRequest } from "../helpers/request";

// Isolates the webhook route's own logic (signature verification, event
// routing) from booking creation, which already has a dedicated test in
// tests/lib/finalize-checkout.test.js.
vi.mock("@/lib/booking/finalize-checkout", () => ({
  finalizeCheckoutSession: vi.fn(async (session) => ({
    ok: true,
    booking: { _id: "fake-booking-id", paymentIntentId: session.payment_intent },
  })),
}));

const { POST } = await import("@/app/api/stripe/webhook/route");
const { finalizeCheckoutSession } = await import("@/lib/booking/finalize-checkout");

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// makeRequest JSON-stringifies its `body` option, which would re-serialize
// (and potentially reorder/reformat) the payload -- signature verification
// needs the EXACT bytes that were signed, so build the Request directly here.
function signedRequestRaw(payloadObject, { secret = webhookSecret } = {}) {
  const payload = JSON.stringify(payloadObject);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return new Request("http://test/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": header, "Content-Type": "application/json" },
    body: payload,
  });
}

const checkoutCompletedEvent = () => ({
  id: "evt_test_1",
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_test_1",
      payment_status: "paid",
      payment_intent: "pi_test_1",
      metadata: { playerId: "player-1" },
    },
  },
});

describe("POST /api/stripe/webhook", () => {
  it("rejects a request with no stripe-signature header", async () => {
    const req = makeRequest("http://test/api/stripe/webhook", {
      method: "POST",
      body: checkoutCompletedEvent(),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("rejects a request signed with the wrong secret", async () => {
    const req = signedRequestRaw(checkoutCompletedEvent(), { secret: "whsec_totally_wrong_secret" });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(finalizeCheckoutSession).not.toHaveBeenCalled();
  });

  it("accepts a correctly signed checkout.session.completed event and finalizes the booking", async () => {
    const req = signedRequestRaw(checkoutCompletedEvent());
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(finalizeCheckoutSession).toHaveBeenCalledTimes(1);
    const passedSession = finalizeCheckoutSession.mock.calls[0][0];
    expect(passedSession.id).toBe("cs_test_1");
  });

  it("acknowledges but ignores event types it doesn't need to act on", async () => {
    const event = checkoutCompletedEvent();
    event.type = "payment_intent.created";
    const req = signedRequestRaw(event);
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(finalizeCheckoutSession).not.toHaveBeenCalled();
  });
});
