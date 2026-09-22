// tests/helpers/tokens.js
// A fake token -> decoded-Firebase-token map used by tests, paired with
// each test file's own `vi.mock("@/lib/firebase-admin", ...)` (mock
// factories are inlined per-file, not imported, since Vitest hoists
// vi.mock calls and inlining keeps that hoisting unambiguous).
export const TEST_USERS = {
  "token-player-1": { uid: "player-1", email: "player1@test.com" },
  "token-player-2": { uid: "player-2", email: "player2@test.com" },
  "token-owner-1": { uid: "owner-1", email: "owner1@test.com" },
  "token-owner-2": { uid: "owner-2", email: "owner2@test.com" },
  "token-admin-1": { uid: "admin-1", email: "admin1@test.com" },
  "token-unknown-uid": { uid: "unknown-uid-not-in-mongo", email: "ghost@test.com" },
};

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
