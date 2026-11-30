import { describe, it, expect, vi } from "vitest";
import { decodeTestToken, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

// "deleted-old-uid" is a Firebase account that no longer exists (see
// DELETED_FIREBASE_UIDS in tests/helpers/tokens.js).
vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

const { POST } = await import("@/app/api/users/route");
const { GET: GET_USER } = await import("@/app/api/users/[uid]/route");
const User = (await import("@/models/User")).default;

function signup(token, body = {}) {
  return POST(makeRequest("http://test/api/users", { method: "POST", headers: authHeader(token), body }));
}

describe("POST /api/users (account creation / role escalation)", () => {
  it("rejects an unauthenticated request", async () => {
    const req = makeRequest("http://test/api/users", { method: "POST", body: { role: "admin" } });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("a signup body claiming role: 'admin' does not create an admin account", async () => {
    const res = await signup("token-player-1", { name: "Attacker", role: "admin" });
    expect(res.status).toBe(201);

    const body = await res.json();
    expect(body.role).toBe("player"); // downgraded, never "admin"

    const stored = await User.findOne({ uid: "player-1" }).lean();
    expect(stored.role).toBe("player");
  });

  it("uid and email always come from the verified token, never the request body", async () => {
    const res = await signup("token-player-1", {
      uid: "someone-elses-uid",
      email: "victim@test.com",
      role: "player",
    });
    const body = await res.json();

    expect(body.uid).toBe("player-1");
    expect(body.email).toBe("player1@test.com");

    const hijackedVictim = await User.findOne({ email: "victim@test.com" });
    expect(hijackedVictim).toBeNull();
  });

  it("creates the profile at signup, before email verification, with the owner's documents", async () => {
    const res = await signup("token-unverified-1", {
      name: "New Owner",
      role: "owner",
      cnic: "35202-1234567-1",
      cnicFrontImage: "data:image/png;base64,FRONT",
      cnicBackImage: "data:image/png;base64,BACK",
    });
    expect(res.status).toBe(201);
    const stored = await User.findOne({ uid: "unverified-1" }).lean();
    expect(stored.role).toBe("owner");
    expect(stored.cnicFrontImage).toBe("data:image/png;base64,FRONT");
  });

  it("rejects oversized CNIC images", async () => {
    const res = await signup("token-unverified-1", {
      role: "owner",
      cnicFrontImage: `data:image/png;base64,${"x".repeat(2_300_000)}`,
    });
    expect(res.status).toBe(413);
  });
});

describe("POST /api/users re-linking an existing profile by email", () => {
  async function seedExistingProfile(uid) {
    return User.create({ uid, email: "existing@test.com", role: "admin", name: "Existing Admin" });
  }

  it("refuses when the caller's email isn't verified (account takeover)", async () => {
    await seedExistingProfile("deleted-old-uid");
    const res = await signup("token-relink-unverified");
    expect(res.status).toBe(409);
    expect((await User.findOne({ email: "existing@test.com" }).lean()).uid).toBe("deleted-old-uid");
  });

  it("refuses when the original Firebase account still exists", async () => {
    await seedExistingProfile("still-active-uid");
    const res = await signup("token-relink-verified");
    expect(res.status).toBe(409);
    expect((await User.findOne({ email: "existing@test.com" }).lean()).uid).toBe("still-active-uid");
  });

  it("re-links only with a verified email AND a deleted original account, keeping the stored role", async () => {
    await seedExistingProfile("deleted-old-uid");
    const res = await signup("token-relink-verified", { role: "player" });
    expect(res.status).toBe(200);
    const stored = await User.findOne({ email: "existing@test.com" }).lean();
    expect(stored.uid).toBe("new-uid-verified");
    expect(stored.role).toBe("admin"); // role is never taken from the request
  });
});

describe("email verification is enforced server-side", () => {
  it("an unverified token can't use signed-in routes", async () => {
    await User.create({ uid: "unverified-1", email: "unverified1@test.com", role: "player" });
    const res = await GET_USER(
      makeRequest("http://test/api/users/unverified-1", { headers: authHeader("token-unverified-1") }),
      { params: { uid: "unverified-1" } }
    );
    expect(res.status).toBe(403);
  });
});

describe("User.uid uniqueness", () => {
  it("two profiles can't share a Firebase uid", async () => {
    await User.init(); // make sure indexes are built
    await User.create({ uid: "dup-uid", email: "a@test.com" });
    await expect(User.create({ uid: "dup-uid", email: "b@test.com" })).rejects.toMatchObject({ code: 11000 });
  });
});
