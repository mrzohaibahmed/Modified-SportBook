// lib/api-client.js
//
// Centralized fetch wrapper for calling this app's own /api/** routes from
// client components. Replaces scattered raw fetch() calls that had no
// reliable way to send the caller's identity to the server.
//
// Two entry points:
//   - apiFetch()  — for endpoints that work with or without a signed-in
//                   user (ground browsing, availability, etc). Attaches a
//                   Bearer token opportunistically when someone is signed
//                   in, but never blocks or throws when nobody is.
//   - authFetch() — for endpoints that require a signed-in user. Throws
//                   before the network call if there is no current
//                   Firebase user, instead of sending a request with no
//                   token that would just be confusing to debug later.
//
// Note: API routes do not verify this token yet (that lands in a later
// phase) — sending it now is what makes that future step possible without
// another frontend migration.
import { auth } from "@/lib/firebase";

/**
 * Returns a fresh Firebase ID token for the current user, or null if
 * nobody is signed in. Relies on Firebase's own getIdToken(), which caches
 * the token until shortly before it expires and transparently refreshes it
 * otherwise — never persisted anywhere ourselves (not localStorage).
 */
export async function getAuthToken() {
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) return null;
  try {
    return await firebaseUser.getIdToken();
  } catch (error) {
    console.error("Failed to get Firebase ID token:", error);
    return null;
  }
}

function buildHeaders(options, token) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}

/** Fetch wrapper for endpoints that work whether or not a user is signed in. */
export async function apiFetch(url, options = {}) {
  const token = await getAuthToken();
  return fetch(url, { ...options, headers: buildHeaders(options, token) });
}

/** Fetch wrapper for endpoints that require a signed-in user. */
export async function authFetch(url, options = {}) {
  const token = await getAuthToken();
  if (!token) {
    throw new Error("You must be signed in to do that.");
  }
  return fetch(url, { ...options, headers: buildHeaders(options, token) });
}
