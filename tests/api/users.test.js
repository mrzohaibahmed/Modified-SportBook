import { describe, it, expect, vi } from "vitest";
import { decodeTestToken } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
  }),
}));

const { POST } = await import("@/app/api/users/route");
const User = (await import("@/models/User")).default;

describe("POST /api/users (account creation / role escalation)", () => {
  it("rejects an unauthenticated request", async () => {
    const req = makeRequest("http://test/api/users", { method: "POST", body: { role: "admin" } });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("a signup body claiming role: 'admin' does not create an admin account", async () => {
    const req = makeRequest("http://test/api/users", {
      method: "POST",
      headers: authHeader("token-player-1"),
      body: { name: "Attacker", role: "admin" },
    });
    const res = await POST(req);
    expect(res.status).toBe(201);

    const body = await res.json();
    expect(body.role).toBe("player"); // downgraded, never "admin"

    const stored = await User.findOne({ uid: "player-1" }).lean();
    expect(stored.role).toBe("player");
  });

  it("uid and email always come from the verified token, never the request body", async () => {
    const req = makeRequest("http://test/api/users", {
      method: "POST",
      headers: authHeader("token-player-1"), // decodes to uid: player-1, email: player1@test.com
      body: { uid: "someone-elses-uid", email: "victim@test.com", role: "player" },
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.uid).toBe("player-1");
    expect(body.email).toBe("player1@test.com");

    const hijackedVictim = await User.findOne({ email: "victim@test.com" });
    expect(hijackedVictim).toBeNull();
  });
});
