import { withSentryConfig } from "@sentry/nextjs/config";
import { REQUIRED_PUBLIC_ENV } from "./lib/env-public.mjs";

const isDev = process.env.NODE_ENV !== "production";

// Checkout is a full-page redirect to Stripe's hosted page (no client-side
// Stripe.js/Elements is loaded), so Stripe domains are deliberately not in
// script-src/frame-src below -- add them back if that ever changes.
const contentSecurityPolicy = [
  "default-src 'self'",
  // 'unsafe-eval' is only needed by the dev server's hot reloading.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // *.googleapis.com covers Firebase Auth and Firebase Storage uploads;
  // *.sentry.io receives error reports.
  "connect-src 'self' https://*.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.geoapify.com https://*.tile.openstreetmap.org https://api.stripe.com https://*.sentry.io",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Browser geolocation is used for "grounds near me" -- allowed for this
  // origin only.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
];

const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    // Runs instrumentation.js at server start (env checks + Sentry).
    // Required on Next.js 14; built in from Next.js 15.
    instrumentationHook: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

const sentryBuildOptions = {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Source maps are only uploaded when a Sentry auth token is configured.
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  silent: !process.env.CI,
  telemetry: false,
};

export default function config(phase) {
  // The browser bundle has the public Firebase settings baked in at build
  // time; without them every page fails to prerender with Firebase's
  // cryptic "auth/invalid-api-key". Fail with a clear message instead.
  if (phase === "phase-production-build") {
    const missing = REQUIRED_PUBLIC_ENV.filter((name) => !process.env[name]?.trim());
    if (missing.length > 0) {
      throw new Error(
        `Cannot build: missing environment variables ${missing.join(", ")}. See .env.example.`
      );
    }
  }
  return withSentryConfig(nextConfig, sentryBuildOptions);
}
