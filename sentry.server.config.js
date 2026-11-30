// Sentry for the Node.js server (API routes, server rendering).
// Inactive until NEXT_PUBLIC_SENTRY_DSN is set.
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: !!dsn,
  environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // Don't attach IP addresses, cookies or request bodies (they can contain
  // CNIC images, emails and payment details).
  sendDefaultPii: false,
});
