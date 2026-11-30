// lib/file-utils.js
// Shared (browser + server) helpers for uploaded files.

/**
 * Storage paths of PRIVATE files. These are never public URLs: they are
 * stored in MongoDB as plain paths and only turned into short-lived signed
 * URLs by the server for the file's owner or an admin.
 *   owners/{uid}/cnic/{file}          -- owner identity card photos
 *   grounds/{uid}/documents/{file}    -- business certificate, utility bill
 */
const PRIVATE_PATH_RE = /^(owners\/[A-Za-z0-9_-]+\/cnic|grounds\/[A-Za-z0-9_-]+\/documents)\/[A-Za-z0-9._-]+$/;

export function isPrivateStoragePath(value) {
  return typeof value === "string" && PRIVATE_PATH_RE.test(value);
}

/** True for a CNIC image path that belongs to `uid`. */
export function isOwnCnicPath(value, uid) {
  return isPrivateStoragePath(value) && value.startsWith(`owners/${uid}/cnic/`);
}

/** True for a ground document path that belongs to `uid`. */
export function isOwnGroundDocumentPath(value, uid) {
  return isPrivateStoragePath(value) && value.startsWith(`grounds/${uid}/documents/`);
}

/** Legacy uploads were stored inline as base64 data URLs. */
export function isDataUrl(value) {
  return typeof value === "string" && value.startsWith("data:");
}

/** Whether a document source (data URL, signed URL or path) is a PDF. */
export function isPdfSource(value) {
  if (typeof value !== "string") return false;
  if (value.startsWith("data:application/pdf")) return true;
  const withoutQuery = value.split("?")[0];
  return /\.pdf$/i.test(withoutQuery);
}
