// tests/helpers/fake-stripe.js
// An in-memory stand-in for the Stripe client, injected with
// __setStripeClientForTests() (tests/setup.js resets it after each test).
// Only the methods this app calls are implemented; each is a vi.fn() so
// tests can assert on calls or override behaviour.
import { vi } from "vitest";

export function makeFakeStripe({ transferDestination = "acct_owner_1" } = {}) {
  let sessionCounter = 0;
  let accountCounter = 0;
  return {
    paymentIntents: {
      retrieve: vi.fn(async (id) => ({
        id,
        transfer_data: transferDestination ? { destination: transferDestination } : null,
      })),
    },
    refunds: {
      create: vi.fn(async (params) => ({
        id: `re_for_${params.payment_intent}`,
        status: "succeeded",
        amount: 100000,
      })),
    },
    checkout: {
      sessions: {
        create: vi.fn(async (params) => {
          sessionCounter += 1;
          return { id: `cs_fake_${sessionCounter}`, url: `https://checkout.stripe.test/${sessionCounter}`, ...params };
        }),
        expire: vi.fn(async (id) => ({ id, status: "expired" })),
        retrieve: vi.fn(),
      },
    },
    accounts: {
      createLoginLink: vi.fn(async (account) => ({ url: `https://connect.stripe.test/login/${account}` })),
      retrieve: vi.fn(async (account) => ({
        id: account,
        charges_enabled: true,
        payouts_enabled: true,
        details_submitted: true,
        capabilities: { card_payments: "active", transfers: "active" },
        requirements: {},
      })),
      create: vi.fn(async () => {
        accountCounter += 1;
        return { id: `acct_new_${accountCounter}`, charges_enabled: false, payouts_enabled: false, capabilities: {} };
      }),
    },
    accountLinks: {
      create: vi.fn(async (params) => ({ url: `https://connect.stripe.test/onboard/${params.account}` })),
    },
  };
}
