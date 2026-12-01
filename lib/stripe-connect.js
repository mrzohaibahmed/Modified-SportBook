// lib/stripe-connect.js
//
// Owners are paid through Stripe Connect Express accounts (destination
// charges: the player pays the platform, 90% is transferred to the owner).
//
// An owner's saved account can be missing (creating it at signup failed) or
// unusable in the current Stripe mode: test-mode account ids don't exist in
// live mode, and an account may have been deleted. These helpers let the
// owner always (re)create a working account from the dashboard, and let
// checkout refuse early -- with a clear message -- when an owner can't
// receive payments yet.
import User from "@/models/User";

// Errors that mean "this account id doesn't exist for this platform/mode".
// Anything else (network trouble, rate limits, Stripe outages) is rethrown:
// a transient error must never make us replace an owner's real account.
const MISSING_ACCOUNT_CODES = new Set(["account_invalid", "resource_missing"]);

export function isMissingAccountError(error) {
  return MISSING_ACCOUNT_CODES.has(error?.code) || error?.statusCode === 404;
}

/** The connected account, or null when none is saved or it doesn't exist (in this mode). */
export async function retrieveOwnerAccount(stripe, accountId) {
  if (!accountId) return null;
  try {
    return await stripe.accounts.retrieve(accountId);
  } catch (error) {
    if (isMissingAccountError(error)) return null;
    throw error;
  }
}

/** Destination charges need the connected account's `transfers` capability. */
export function isAccountPaymentReady(account) {
  return account?.capabilities?.transfers === "active";
}

// Public pages ask "can this ground take payments?" on every view; cache the
// answer per account so that doesn't become a Stripe call per page view.
// "Not ready" is cached briefly so an owner who just finished onboarding
// shows up as bookable within a minute.
const READY_TTL_MS = 10 * 60 * 1000;
const NOT_READY_TTL_MS = 60 * 1000;
const readinessCache = new Map();

/**
 * Whether players can pay for this account's grounds right now.
 * true / false, or null when Stripe couldn't be reached (unknown -- callers
 * shouldn't block on it; checkout re-checks anyway).
 */
export async function getAccountPaymentsReady(stripe, accountId) {
  if (!stripe || !accountId) return false;
  const cached = readinessCache.get(accountId);
  if (cached && Date.now() - cached.at < (cached.ready ? READY_TTL_MS : NOT_READY_TTL_MS)) {
    return cached.ready;
  }
  try {
    const ready = isAccountPaymentReady(await retrieveOwnerAccount(stripe, accountId));
    readinessCache.set(accountId, { ready, at: Date.now() });
    return ready;
  } catch (error) {
    console.warn(`Couldn't check Stripe account ${accountId}:`, error?.message);
    return null;
  }
}

/** Test-only: forget cached readiness answers. */
export function __clearPaymentsReadyCacheForTests() {
  readinessCache.clear();
}

export function ownerAccountParams(email) {
  return {
    type: "express",
    ...(email ? { email } : {}),
    business_type: "individual",
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
  };
}

/**
 * Returns the owner's usable connected account, creating (and saving) a new
 * one when none is saved or the saved one doesn't exist in this Stripe mode.
 *
 * @returns {Promise<{ account: object, created: boolean }>}
 */
export async function ensureOwnerAccount(stripe, mongoUser) {
  const existing = await retrieveOwnerAccount(stripe, mongoUser.stripeAccountId);
  if (existing) return { account: existing, created: false };

  if (mongoUser.stripeAccountId) {
    console.warn(
      `Owner ${mongoUser.uid}: saved Stripe account ${mongoUser.stripeAccountId} doesn't exist in this Stripe mode; creating a new one.`
    );
  }

  // Same key for a double-click / retry within the same minute, so one
  // click can't create two accounts.
  const minute = Math.floor(Date.now() / 60_000);
  const account = await stripe.accounts.create(ownerAccountParams(mongoUser.email), {
    idempotencyKey: `owner-account-${mongoUser.uid}-${mongoUser.stripeAccountId || "none"}-${minute}`,
  });

  await User.updateOne({ _id: mongoUser._id }, { $set: { stripeAccountId: account.id } });
  return { account, created: true };
}
