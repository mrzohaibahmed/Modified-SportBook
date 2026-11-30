// lib/storage-upload.js  (browser)
//
// Uploads files straight from the browser to Firebase Storage, so large
// photos never pass through our API (Vercel rejects request bodies over
// 4.5 MB, which base64 photos used to exceed). Access is enforced by
// storage.rules: each user may only write under their own uid.
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { app } from "@/lib/firebase";

export const MAX_GROUND_PHOTO_BYTES = 5 * 1024 * 1024; // keep in sync with storage.rules
export const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;

const EXTENSION_BY_TYPE = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

function extensionFor(file) {
  if (EXTENSION_BY_TYPE[file.type]) return EXTENSION_BY_TYPE[file.type];
  const fromName = String(file.name || "").split(".").pop();
  return /^[a-z0-9]{1,5}$/i.test(fromName) ? fromName.toLowerCase() : "bin";
}

function newFileName(file, prefix = "") {
  return `${prefix}${crypto.randomUUID()}.${extensionFor(file)}`;
}

async function upload(path, file) {
  const fileRef = ref(getStorage(app), path);
  await uploadBytes(fileRef, file, { contentType: file.type || undefined });
  return fileRef;
}

/** Public ground photo -> its permanent download URL (stored in ground.images). */
export async function uploadGroundPhoto(file, uid) {
  const fileRef = await upload(`grounds/${uid}/photos/${newFileName(file)}`, file);
  return getDownloadURL(fileRef);
}

/** Private ground document -> its storage path (never a public URL). */
export async function uploadGroundDocument(file, uid) {
  const path = `grounds/${uid}/documents/${newFileName(file)}`;
  await upload(path, file);
  return path;
}

/** Private CNIC photo -> its storage path (never a public URL). */
export async function uploadCnicImage(file, uid, side) {
  const path = `owners/${uid}/cnic/${newFileName(file, `${side}-`)}`;
  await upload(path, file);
  return path;
}

/** The signup form keeps CNIC photos as data URLs for its previews. */
export function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl).split(",");
  const type = /data:([^;]+);base64/.exec(header)?.[1] || "application/octet-stream";
  const bytes = Uint8Array.from(atob(base64 || ""), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}
