// lib/monitoring.js
//
// One place to report errors that someone needs to know about (failed
// refunds, payments that couldn't become bookings, webhook failures).
// Always logs; also sends to Sentry when NEXT_PUBLIC_SENTRY_DSN is set.
import * as Sentry from "@sentry/nextjs";

const sentryEnabled = () => !!process.env.NEXT_PUBLIC_SENTRY_DSN;

export function reportError(error, { message, ...context } = {}) {
  console.error(`❌ ${message || "Unexpected error"}:`, error);
  if (sentryEnabled()) {
    Sentry.captureException(error, { extra: { message, ...context } });
  }
}

/** For important events that aren't exceptions (e.g. an automatic refund). */
export function reportWarning(message, context = {}) {
  console.warn(`⚠️ ${message}`, context);
  if (sentryEnabled()) {
    Sentry.captureMessage(message, { level: "warning", extra: context });
  }
}
