// tests/helpers/tokens.js
// A fake token -> decoded-Firebase-token map used by tests, paired with
// each test file's own `vi.mock("@/lib/firebase-admin", ...)` (mock
// factories are inlined per-file, not imported, since Vitest hoists
// vi.mock calls and inlining keeps that hoisting unambiguous).
//
// Every normal test user has a verified email, as real users must before
// the API accepts their token (see lib/auth/server-auth.js).
export const TEST_USERS = {
  "token-player-1": { uid: "player-1", email: "player1@test.com", email_verified: true },
  "token-player-2": { uid: "player-2", email: "player2@test.com", email_verified: true },
  "token-owner-1": { uid: "owner-1", email: "owner1@test.com", email_verified: true },
  "token-owner-2": { uid: "owner-2", email: "owner2@test.com", email_verified: true },
  "token-admin-1": { uid: "admin-1", email: "admin1@test.com", email_verified: true },
  "token-unknown-uid": { uid: "unknown-uid-not-in-mongo", email: "ghost@test.com", email_verified: true },
  // Signed up but hasn't clicked the verification link yet.
  "token-unverified-1": { uid: "unverified-1", email: "unverified1@test.com", email_verified: false },
  // New Firebase accounts using the email of an existing profile
  // (existing@test.com), with and without a verified email.
  "token-relink-unverified": { uid: "new-uid-unverified", email: "existing@test.com", email_verified: false },
  "token-relink-verified": { uid: "new-uid-verified", email: "existing@test.com", email_verified: true },
};

// Firebase accounts that "no longer exist" (for the profile re-link tests).
export const DELETED_FIREBASE_UIDS = new Set(["deleted-old-uid"]);

/**
 * Stand-in for admin.auth().getUser(). Every test file's firebase-admin
 * mock must include it: test files share one module cache (vitest
 * isolate: false), so whichever file's mock loads first is used by all.
 */
export async function getTestFirebaseUser(uid) {
  if (DELETED_FIREBASE_UIDS.has(uid)) {
    const err = new Error("There is no user record corresponding to this identifier.");
    err.code = "auth/user-not-found";
    throw err;
  }
  return { uid };
}

/** Stand-in for the Admin SDK storage bucket: signs any path predictably. */
export function getTestAdminBucket() {
  return {
    file: (path) => ({
      getSignedUrl: async () => [`https://signed.test/${path}?sig=1`],
    }),
  };
}

export function decodeTestToken(token) {
  if (token === "expired-token") {
    const err = new Error("Token expired");
    err.code = "auth/id-token-expired";
    throw err;
  }
  if (!token || typeof token !== "string" || token.startsWith("invalid-")) {
    throw new Error("Invalid token");
  }
  const decoded = TEST_USERS[token];
  if (!decoded) throw new Error(`Unknown test token: ${token}`);
  return decoded;
}
