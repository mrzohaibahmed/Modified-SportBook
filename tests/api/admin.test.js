import { describe, it, expect, vi } from "vitest";
import { decodeTestToken, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

const { GET: overviewGET } = await import("@/app/api/admin/overview/route");
const { GET: usersListGET } = await import("@/app/api/users/route");
const User = (await import("@/models/User")).default;

async function seedUser(uid, role) {
  return User.create({ uid, email: `${uid}@test.com`, role, name: uid });
}

describe("Admin routes reject non-admin callers", () => {
  it("GET /api/admin/overview: unauthenticated -> 401", async () => {
    const res = await overviewGET(makeRequest("http://test/api/admin/overview"));
    expect(res.status).toBe(401);
  });

  it("GET /api/admin/overview: player token -> 403", async () => {
    await seedUser("player-1", "player");
    const req = makeRequest("http://test/api/admin/overview", { headers: authHeader("token-player-1") });
    const res = await overviewGET(req);
    expect(res.status).toBe(403);
  });

  it("GET /api/admin/overview: owner token -> 403", async () => {
    await seedUser("owner-1", "owner");
    const req = makeRequest("http://test/api/admin/overview", { headers: authHeader("token-owner-1") });
    const res = await overviewGET(req);
    expect(res.status).toBe(403);
  });

  it("GET /api/admin/overview: admin token -> 200", async () => {
    await seedUser("admin-1", "admin");
    const req = makeRequest("http://test/api/admin/overview", { headers: authHeader("token-admin-1") });
    const res = await overviewGET(req);
    expect(res.status).toBe(200);
  });

  it("GET /api/users (full directory incl. CNIC/Stripe fields): player token -> 403", async () => {
    await seedUser("player-1", "player");
    const req = makeRequest("http://test/api/users", { headers: authHeader("token-player-1") });
    const res = await usersListGET(req);
    expect(res.status).toBe(403);
  });

  it("GET /api/users: admin token -> 200", async () => {
    await seedUser("admin-1", "admin");
    const req = makeRequest("http://test/api/users", { headers: authHeader("token-admin-1") });
    const res = await usersListGET(req);
    expect(res.status).toBe(200);
  });
});
