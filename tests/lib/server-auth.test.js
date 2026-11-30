import { describe, it, expect, vi, beforeEach } from "vitest";
import { decodeTestToken, TEST_USERS, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

// Imported after the mock so server-auth.js picks up the mocked admin SDK.
const { authenticateRequest, requireUser, requireRole, requireAdmin, requireOwner, requirePlayer, requireOwnership, AuthError } =
  await import("@/lib/auth/server-auth");
const User = (await import("@/models/User")).default;

async function seedUser(overrides = {}) {
  return User.create({
    uid: overrides.uid || "player-1",
    email: overrides.email || "player1@test.com",
    role: overrides.role || "player",
    name: overrides.name || "Test User",
  });
}

describe("authenticateRequest", () => {
  it("rejects a request with no Authorization header", async () => {
    const req = makeRequest("http://test/api/x");
    await expect(authenticateRequest(req)).rejects.toThrow(AuthError);
  });

  it("rejects a malformed Authorization header (no Bearer scheme)", async () => {
    const req = makeRequest("http://test/api/x", { headers: { Authorization: "token-player-1" } });
    await expect(authenticateRequest(req)).rejects.toThrow(AuthError);
  });

  it("rejects an invalid token", async () => {
    const req = makeRequest("http://test/api/x", { headers: authHeader("invalid-garbage") });
    await expect(authenticateRequest(req)).rejects.toThrow(AuthError);
  });

  it("rejects an expired token", async () => {
    const req = makeRequest("http://test/api/x", { headers: authHeader("expired-token") });
    await expect(authenticateRequest(req)).rejects.toThrow(AuthError);
  });

  it("accepts a valid token and returns the decoded identity", async () => {
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    const decoded = await authenticateRequest(req);
    expect(decoded).toEqual(TEST_USERS["token-player-1"]);
  });
});

describe("requireUser", () => {
  it("throws a distinguishable 404 when the token is valid but no Mongo user exists", async () => {
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-unknown-uid") });
    await expect(requireUser(req)).rejects.toMatchObject({ status: 404 });
  });

  it("returns {uid, email, mongoUser} when the Mongo user exists", async () => {
    await seedUser({ uid: "player-1", email: "player1@test.com", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    const result = await requireUser(req);
    expect(result.uid).toBe("player-1");
    expect(result.email).toBe("player1@test.com");
    expect(result.mongoUser.role).toBe("player");
  });

  it("never trusts a client-supplied role -- role always comes from MongoDB", async () => {
    // Even if a caller's Firebase token/claims said nothing about role, and
    // even if a request body claimed role: "admin", requireUser only ever
    // reads mongoUser.role from the database record.
    await seedUser({ uid: "player-1", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    const { mongoUser } = await requireUser(req);
    expect(mongoUser.role).toBe("player");
  });
});

describe("requireRole / requireAdmin / requireOwner / requirePlayer", () => {
  it("rejects a player token on an admin-only action", async () => {
    await seedUser({ uid: "player-1", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    await expect(requireAdmin(req)).rejects.toMatchObject({ status: 403 });
  });

  it("rejects an owner token on an admin-only action", async () => {
    await seedUser({ uid: "owner-1", role: "owner" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-owner-1") });
    await expect(requireAdmin(req)).rejects.toMatchObject({ status: 403 });
  });

  it("allows an admin token on an admin-only action", async () => {
    await seedUser({ uid: "admin-1", role: "admin" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-admin-1") });
    const result = await requireAdmin(req);
    expect(result.mongoUser.role).toBe("admin");
  });

  it("allows a player token on a player-only action, rejects it for owner-only", async () => {
    await seedUser({ uid: "player-1", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    await expect(requirePlayer(req)).resolves.toBeTruthy();
    await expect(requireOwner(req)).rejects.toMatchObject({ status: 403 });
  });
});

describe("requireOwnership", () => {
  it("allows the resource's own owner", async () => {
    await seedUser({ uid: "player-1", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    await expect(requireOwnership(req, "player-1")).resolves.toBeTruthy();
  });

  it("rejects a caller who is not the resource owner and not an admin", async () => {
    await seedUser({ uid: "player-1", role: "player" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-player-1") });
    await expect(requireOwnership(req, "someone-elses-uid")).rejects.toMatchObject({ status: 403 });
  });

  it("allows an admin to act on a resource they do not own", async () => {
    await seedUser({ uid: "admin-1", role: "admin" });
    const req = makeRequest("http://test/api/x", { headers: authHeader("token-admin-1") });
    await expect(requireOwnership(req, "someone-elses-uid")).resolves.toBeTruthy();
  });
});
