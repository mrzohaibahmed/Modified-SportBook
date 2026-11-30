// lib/env.js
//
// Startup check for environment variables, so a misconfigured deploy fails
// immediately with a clear list of what's missing instead of breaking
// later in confusing ways (e.g. Firebase's "auth/invalid-api-key").

// Needed in the browser bundle -- these are baked in at BUILD time.
import { REQUIRED_PUBLIC_ENV } from "./env-public.mjs";

export { REQUIRED_PUBLIC_ENV };

// Needed by the server at runtime.
export const REQUIRED_SERVER_ENV = [
  "MONGODB_URI",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
];

export const REQUIRED_IN_PRODUCTION_ENV = ["CRON_SECRET"];

// Missing these degrades a feature but the app still works.
export const RECOMMENDED_ENV = [
  ["NEXT_PUBLIC_APP_URL", "Stripe redirects and email links use the request's host instead"],
  ["SMTP_HOST", "booking/cancellation emails are not sent"],
  ["SMTP_USER", "booking/cancellation emails are not sent"],
  ["SMTP_PASS", "booking/cancellation emails are not sent"],
  ["SMTP_FROM_EMAIL", "booking/cancellation emails are not sent"],
  ["UPSTASH_REDIS_REST_URL", "rate limits are per server instance only"],
  ["UPSTASH_REDIS_REST_TOKEN", "rate limits are per server instance only"],
  ["NEXT_PUBLIC_SENTRY_DSN", "errors are only logged, not reported to Sentry"],
];

const isBlank = (value) => typeof value !== "string" || value.trim() === "";

export function findMissingEnv(env = process.env) {
  const isProduction = env.NODE_ENV === "production";
  const required = [
    ...REQUIRED_PUBLIC_ENV,
    ...REQUIRED_SERVER_ENV,
    ...(isProduction ? REQUIRED_IN_PRODUCTION_ENV : []),
  ];
  return {
    missing: required.filter((name) => isBlank(env[name])),
    degraded: RECOMMENDED_ENV.filter(([name]) => isBlank(env[name])),
  };
}

/**
 * Logs what's missing. In production, missing required variables throw so
 * the deploy fails fast instead of serving half-working pages.
 */
export function validateServerEnv(env = process.env) {
  const { missing, degraded } = findMissingEnv(env);

  const degradedFeatures = [...new Set(degraded.map(([, effect]) => effect))];
  for (const effect of degradedFeatures) {
    const names = degraded.filter(([, e]) => e === effect).map(([n]) => n);
    console.warn(`⚠️  ${names.join(", ")} not set: ${effect}.`);
  }

  if (missing.length > 0) {
    const message = `Missing required environment variables: ${missing.join(", ")}. See .env.example.`;
    if (env.NODE_ENV === "production") {
      throw new Error(message);
    }
    console.error(`❌ ${message}`);
  }
  return { missing, degraded };
}
