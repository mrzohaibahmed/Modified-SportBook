// lib/validate.js
import { NextResponse } from "next/server";
import { z } from "zod";

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

/** A Mongo ObjectId, as a string (matches how every model here stores refs). */
export const objectIdSchema = z.string().regex(OBJECT_ID_RE, "must be a valid id");

/**
 * Parses `body` against a zod `schema`. On failure, returns a ready-to-send
 * 400 NextResponse using the app's existing `{ message }` shape so callers
 * don't need their own error formatting. On success, returns the parsed
 * (type-coerced, defaulted) data.
 */
export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path?.join(".");
    const message = issue ? (path ? `${path}: ${issue.message}` : issue.message) : "Invalid request body";
    return { ok: false, response: NextResponse.json({ message }, { status: 400 }) };
  }
  return { ok: true, data: result.data };
}
