// lib/private-files.js  (server only)
//
// Turns private storage paths (CNIC photos, ground verification documents)
// into short-lived signed URLs. Call ONLY after checking that the caller is
// the file's owner or an admin -- the Admin SDK bypasses Storage rules.
import { getAdminBucket } from "@/lib/firebase-admin";
import { isPrivateStoragePath } from "@/lib/file-utils";

const SIGNED_URL_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Returns a viewable URL for a stored document value:
 *   - private storage path -> 15-minute signed URL
 *   - anything else (legacy base64 data URL, empty) -> returned unchanged
 */
export async function toViewableUrl(value) {
  if (!isPrivateStoragePath(value)) return value;
  try {
    const [url] = await getAdminBucket()
      .file(value)
      .getSignedUrl({ version: "v4", action: "read", expires: Date.now() + SIGNED_URL_TTL_MS });
    return url;
  } catch (error) {
    console.error(`Could not sign URL for ${value}:`, error?.message || error);
    return "";
  }
}

/** Copy of `doc` with the given document fields replaced by viewable URLs. */
export async function withViewableUrls(doc, fields) {
  if (!doc) return doc;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  await Promise.all(
    fields.map(async (field) => {
      if (plain[field]) plain[field] = await toViewableUrl(plain[field]);
    })
  );
  return plain;
}

export const GROUND_DOCUMENT_FIELDS = ["businessRegistrationCertificate", "utilityBillCopy"];
export const CNIC_IMAGE_FIELDS = ["cnicFrontImage", "cnicBackImage"];
