// lib/background.js
//
// Work that shouldn't delay the HTTP response (e.g. confirmation emails).
//
// On Vercel a function can be frozen as soon as its response is sent, so a
// promise that is merely started and not awaited ("fire and forget") may
// never finish -- emails were silently dropped. waitUntil() tells the
// platform to keep the function alive until the task settles. Outside
// Vercel (local dev, tests) it is a no-op and the promise just runs.
import { waitUntil } from "@vercel/functions";
import { reportError } from "@/lib/monitoring";

export function runInBackground(task, label) {
  const promise = Promise.resolve()
    .then(task)
    .catch((error) => reportError(error, { message: `Background task failed: ${label}` }));
  try {
    waitUntil(promise);
  } catch {
    // Not running on a platform that supports waitUntil; nothing to do.
  }
  return promise;
}
