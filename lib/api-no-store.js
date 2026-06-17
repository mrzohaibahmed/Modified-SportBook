import { NextResponse } from "next/server";

/** Prevent Next.js from statically caching route handler responses. */
export const dynamic = "force-dynamic";

/** Client fetch options so admin dashboards always read fresh API data. */
export const adminFetchOptions = { cache: "no-store" };

export function jsonNoStore(body, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(body, { ...init, headers });
}
