// Private files (CNIC photos, ground verification documents) live in
// Firebase Storage; MongoDB keeps only their paths, and the server hands out
// short-lived signed URLs to the owner and admins.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { decodeTestToken, getTestFirebaseUser, getTestAdminBucket } from "../helpers/tokens";
import { makeRequest, authHeader } from "../helpers/request";

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token) => decodeTestToken(token),
    getUser: async (uid) => getTestFirebaseUser(uid),
  }),
  getAdminBucket: () => getTestAdminBucket(),
}));

const { GET, POST, PUT } = await import("@/app/api/grounds/route");
const { GET: PENDING } = await import("@/app/api/admin/grounds/pending/route");
const { POST: CREATE_USER } = await import("@/app/api/users/route");
const User = (await import("@/models/User")).default;
const Ground = (await import("@/models/Ground")).default;

const OWN_CERT = "grounds/owner-1/documents/cert.pdf";
const OWN_BILL = "grounds/owner-1/documents/bill.jpg";

const newGroundBody = (overrides = {}) => ({
  name: "Uploads Arena",
  address: "Gulberg, Lahore",
  pricePerHour: 3000,
  sportType: "Futsal",
  images: ["https://firebasestorage.googleapis.com/v0/b/x/o/grounds%2Fowner-1%2Fphotos%2Fa.jpg?alt=media"],
  businessRegistrationCertificate: OWN_CERT,
  utilityBillCopy: OWN_BILL,
  ...overrides,
});

function postGround(body, token = "token-owner-1") {
  return POST(makeRequest("http://test/api/grounds", { method: "POST", headers: authHeader(token), body }));
}

beforeEach(async () => {
  await User.create({ uid: "owner-1", email: "owner1@test.com", role: "owner" });
  await User.create({ uid: "admin-1", email: "admin1@test.com", role: "admin" });
});

describe("ground uploads", () => {
  it("accepts documents from the owner's own private folder and returns signed URLs to them", async () => {
    const res = await postGround(newGroundBody());
    expect(res.status).toBe(201);
    const { ground } = await res.json();
    expect(ground.businessRegistrationCertificate).toBe(`https://signed.test/${OWN_CERT}?sig=1`);

    // Stored as the path, not the expiring URL.
    const stored = await Ground.findById(ground._id).lean();
    expect(stored.businessRegistrationCertificate).toBe(OWN_CERT);
  });

  it("rejects documents pointing into another owner's folder", async () => {
    const res = await postGround(newGroundBody({ utilityBillCopy: "grounds/owner-2/documents/theirs.pdf" }));
    expect(res.status).toBe(400);
  });

  it("rejects non-image photo values", async () => {
    const res = await postGround(newGroundBody({ images: ["javascript:alert(1)"] }));
    expect(res.status).toBe(400);
  });

  it("an edit that sends back the signed display URL keeps the stored document", async () => {
    const ground = await Ground.create({
      ...newGroundBody(),
      ownerId: "owner-1",
      isActive: true,
    });
    const res = await PUT(
      makeRequest("http://test/api/grounds", {
        method: "PUT",
        headers: authHeader("token-owner-1"),
        body: {
          id: String(ground._id),
          name: "Renamed Arena",
          businessRegistrationCertificate: `https://signed.test/${OWN_CERT}?sig=1`,
        },
      })
    );
    expect(res.status).toBe(200);
    const stored = await Ground.findById(ground._id).lean();
    expect(stored.name).toBe("Renamed Arena");
    expect(stored.businessRegistrationCertificate).toBe(OWN_CERT);
  });

  it("admins get signed URLs for pending grounds' documents; the public gets none", async () => {
    await Ground.create({ ...newGroundBody(), ownerId: "owner-1", isActive: false });

    const pending = await (await PENDING(
      makeRequest("http://test/api/admin/grounds/pending", { headers: authHeader("token-admin-1") })
    )).json();
    expect(pending.grounds[0].utilityBillCopy).toBe(`https://signed.test/${OWN_BILL}?sig=1`);

    await Ground.updateMany({}, { isActive: true });
    const publicList = await (await GET(makeRequest("http://test/api/grounds"))).json();
    expect(JSON.stringify(publicList)).not.toContain("documents/");
  });
});

describe("CNIC uploads at signup", () => {
  it("accepts CNIC photos from the user's own private folder", async () => {
    const res = await CREATE_USER(
      makeRequest("http://test/api/users", {
        method: "POST",
        headers: authHeader("token-unverified-1"),
        body: {
          role: "owner",
          cnic: "35202-1234567-1",
          cnicFrontImage: "owners/unverified-1/cnic/front-a.jpg",
          cnicBackImage: "owners/unverified-1/cnic/back-b.jpg",
        },
      })
    );
    expect(res.status).toBe(201);
    expect((await User.findOne({ uid: "unverified-1" }).lean()).cnicFrontImage).toBe(
      "owners/unverified-1/cnic/front-a.jpg"
    );
  });

  it("rejects CNIC paths in someone else's folder", async () => {
    const res = await CREATE_USER(
      makeRequest("http://test/api/users", {
        method: "POST",
        headers: authHeader("token-unverified-1"),
        body: { role: "owner", cnicFrontImage: "owners/owner-1/cnic/front-a.jpg" },
      })
    );
    expect(res.status).toBe(400);
  });
});
