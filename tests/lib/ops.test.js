import { describe, it, expect, vi, afterEach } from "vitest";
import { findMissingEnv, validateServerEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { escapeHtml } from "@/lib/email-templates";
import { isPdfSource, isOwnGroundDocumentPath, isOwnCnicPath } from "@/lib/file-utils";

const fullEnv = {
  NODE_ENV: "production",
  NEXT_PUBLIC_FIREBASE_API_KEY: "x",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "x",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "x",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "x",
  NEXT_PUBLIC_FIREBASE_APP_ID: "x",
  MONGODB_URI: "x",
  FIREBASE_PROJECT_ID: "x",
  FIREBASE_CLIENT_EMAIL: "x",
  FIREBASE_PRIVATE_KEY: "x",
  STRIPE_SECRET_KEY: "x",
  STRIPE_WEBHOOK_SECRET: "x",
  CRON_SECRET: "x",
};

describe("startup env validation", () => {
  it("passes with everything required set", () => {
    expect(findMissingEnv(fullEnv).missing).toEqual([]);
  });

  it("names exactly what's missing, and refuses to start in production", () => {
    const env = { ...fullEnv, STRIPE_WEBHOOK_SECRET: "", MONGODB_URI: undefined };
    expect(findMissingEnv(env).missing).toEqual(["MONGODB_URI", "STRIPE_WEBHOOK_SECRET"]);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => validateServerEnv(env)).toThrow(/MONGODB_URI, STRIPE_WEBHOOK_SECRET/);
  });

  it("only logs in development, and doesn't require CRON_SECRET there", () => {
    const env = { ...fullEnv, NODE_ENV: "development", CRON_SECRET: "", MONGODB_URI: "" };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => validateServerEnv(env)).not.toThrow();
    expect(findMissingEnv(env).missing).toEqual(["MONGODB_URI"]);
    expect(error).toHaveBeenCalled();
  });
});

describe("rate limiter", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const req = () => new Request("http://test/x", { headers: { "x-forwarded-for": "203.0.113.7" } });

  it("in memory: allows up to the limit, then answers with a retry time", async () => {
    const opts = { limit: 2, windowMs: 60_000 };
    expect((await checkRateLimit(req(), "t-mem", opts)).allowed).toBe(true);
    expect((await checkRateLimit(req(), "t-mem", opts)).allowed).toBe(true);
    const third = await checkRateLimit(req(), "t-mem", opts);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("counts per identifier (e.g. per signed-in user) when given", async () => {
    const opts = { limit: 1, windowMs: 60_000 };
    expect((await checkRateLimit(req(), "t-id", { ...opts, identifier: "user-a" })).allowed).toBe(true);
    expect((await checkRateLimit(req(), "t-id", { ...opts, identifier: "user-b" })).allowed).toBe(true);
    expect((await checkRateLimit(req(), "t-id", { ...opts, identifier: "user-a" })).allowed).toBe(false);
  });

  it("uses Upstash when configured (shared across server instances)", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tkn");
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify([{ result: null }, { result: 6 }, { result: 30_000 }]))
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkRateLimit(req(), "t-up", { limit: 5, windowMs: 60_000, identifier: "u1" });
    expect(result).toEqual({ allowed: false, retryAfterSeconds: 30 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://upstash.test/pipeline");
    expect(init.headers.Authorization).toBe("Bearer tkn");
    expect(JSON.parse(init.body)[1]).toEqual(["INCR", "rl:t-up:u1"]);
  });

  it("fails open if Upstash is unreachable (a limiter outage must not take the site down)", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tkn");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await checkRateLimit(req(), "t-down", { limit: 1, windowMs: 60_000 })).allowed).toBe(true);
  });
});

describe("helpers", () => {
  it("escapes HTML used in emails", () => {
    expect(escapeHtml(`<a href="x">Hi</a> & 'bye'`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Hi&lt;/a&gt; &amp; &#39;bye&#39;"
    );
  });

  it("recognises PDFs from data URLs and signed Storage URLs", () => {
    expect(isPdfSource("data:application/pdf;base64,AAA")).toBe(true);
    expect(isPdfSource("https://storage.googleapis.com/b/grounds/u/documents/a.pdf?X-Goog-Signature=1")).toBe(true);
    expect(isPdfSource("https://storage.googleapis.com/b/grounds/u/documents/a.jpg?X-Goog-Signature=1")).toBe(false);
  });

  it("only treats a private path as yours when it's in your own folder", () => {
    expect(isOwnGroundDocumentPath("grounds/owner-1/documents/abc.pdf", "owner-1")).toBe(true);
    expect(isOwnGroundDocumentPath("grounds/owner-2/documents/abc.pdf", "owner-1")).toBe(false);
    expect(isOwnGroundDocumentPath("grounds/owner-1/documents/../../x", "owner-1")).toBe(false);
    expect(isOwnCnicPath("owners/u1/cnic/front-1.jpg", "u1")).toBe(true);
    expect(isOwnCnicPath("owners/u2/cnic/front-1.jpg", "u1")).toBe(false);
  });
});
