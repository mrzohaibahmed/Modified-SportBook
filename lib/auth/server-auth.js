// lib/auth/server-auth.js
//
// Single choke point for verifying who is calling an API route.
//
// IMPORTANT (Phase 1): these helpers exist as a reusable foundation but are
// NOT yet wired into any app/api/** route. Existing routes still read
// identity fields from the request body/query as before — that migration
// is Phase 2+. Nothing here changes current API behavior.
//
// Rule of thumb for every future caller: the verified `uid` returned below
// is the ONLY trustworthy identity. Never fall back to a client-supplied
// uid/email/role from the request body or query string.
import { getAdminAuth } from "@/lib/firebase-admin";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function extractBearerToken(request) {
  const header = request.headers.get("authorization");
  if (!header) {
    throw new AuthError("Missing Authorization header.", 401);
  }
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new AuthError("Authorization header must be 'Bearer <token>'.", 401);
  }
  return token;
}

/**
 * Verifies the Firebase ID token on `request` and returns Firebase's
 * decoded token (uid, email, etc). Throws AuthError on any missing,
 * malformed, invalid, or expired token.
 */
export async function authenticateRequest(request) {
  const token = extractBearerToken(request);
  try {
    return await getAdminAuth().verifyIdToken(token);
  } catch {
    throw new AuthError("Invalid or expired authentication token.", 401);
  }
}

/**
 * Authenticates the request, then loads the matching MongoDB user.
 * Returns { uid, email, mongoUser }. `mongoUser.role` is the authoritative
 * application role — Firebase custom claims are not used in this project.
 *
 * If the token is valid but no MongoDB user exists yet for that uid, this
 * throws a distinguishable AuthError (status 404) rather than silently
 * creating one or falling back to any client-supplied identity.
 */
export async function requireUser(request) {
  const decoded = await authenticateRequest(request);
  await connectToDatabase();
  const mongoUser = await User.findOne({ uid: decoded.uid });
  if (!mongoUser) {
    throw new AuthError(
      "No account found for this signed-in user. Please sign in again.",
      404
    );
  }
  return { uid: decoded.uid, email: decoded.email, mongoUser };
}

/** Requires a signed-in user whose MongoDB role is exactly `role`. */
export async function requireRole(request, role) {
  const authed = await requireUser(request);
  if (authed.mongoUser.role !== role) {
    throw new AuthError(`This action requires the '${role}' role.`, 403);
  }
  return authed;
}

export function requireAdmin(request) {
  return requireRole(request, "admin");
}

export function requireOwner(request) {
  return requireRole(request, "owner");
}

export function requirePlayer(request) {
  return requireRole(request, "player");
}

/**
 * Requires a signed-in user whose verified uid matches `resourceOwnerUid`
 * (the resource's own stored owner/player id — never a client-supplied
 * one). Admins are also allowed through, since they legitimately act on
 * behalf of any resource elsewhere in the app.
 */
export async function requireOwnership(request, resourceOwnerUid) {
  const authed = await requireUser(request);
  if (authed.uid !== resourceOwnerUid && authed.mongoUser.role !== "admin") {
    throw new AuthError("You do not have permission to access this resource.", 403);
  }
  return authed;
}
