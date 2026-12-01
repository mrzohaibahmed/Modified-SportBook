// lib/firebase-admin.js
// Server-only Firebase Admin SDK. Never import this from client components —
// it reads service-account credentials that must not reach the browser bundle.
// firebase-admin 14 (installed here) only exposes the modular API (the old namespaced
// `admin.auth()` / `admin.credential` / `admin.apps` were removed), so import
// from the subpath entry points.
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";

function normalizePrivateKey(key) {
  if (!key) return key;
  // .env files can't hold real newlines, so the key is usually stored with
  // literal "\n" sequences that need to become actual line breaks.
  return key.includes("\\n") ? key.replace(/\\n/g, "\n") : key;
}

function getFirebaseAdminApp() {
  // getApps() is the SDK's own global registry, so this check is safe
  // across Next.js dev-mode hot reloads even though this module may be
  // re-evaluated — it never double-initializes the underlying app.
  const existing = getApps();
  if (existing.length) {
    return existing[0];
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in your environment."
    );
  }

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    storageBucket:
      process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || undefined,
  });
}

/** The Firebase Admin Auth instance, initialized lazily on first use. */
export function getAdminAuth() {
  return getAuth(getFirebaseAdminApp());
}

/**
 * The project's default Cloud Storage bucket (Admin SDK -- bypasses
 * Storage security rules, so only call it after an authorization check).
 */
export function getAdminBucket() {
  return getStorage(getFirebaseAdminApp()).bucket();
}
