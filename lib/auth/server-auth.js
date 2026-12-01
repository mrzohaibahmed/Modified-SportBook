// lib/auth/server-auth.js
//
// Single choke point for verifying who is calling an API route.
//
// Rule of thumb for every caller: the verified `uid` returned below is the
// ONLY trustworthy identity. Never fall back to a client-supplied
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
 *
 * By default the token's email must be verified. The login UI already
 * blocks unverified users, but that check runs in the browser and is
 * trivially skipped by calling the API directly -- this is the check that
 * actually holds. Only account creation at signup (POST /api/users), which
 * necessarily happens before the user clicks the verification link,
 * passes { requireVerifiedEmail: false }.
 */
export async function authenticateRequest(request, { requireVerifiedEmail = true } = {}) {
  const token = extractBearerToken(request);
  let decoded;
  try {
    decoded = await getAdminAuth().verifyIdToken(token);
  } catch (error) {
    // Bad/expired tokens carry an "auth/..." code and are routine. Anything
    // else means the server itself is broken (e.g. Firebase Admin not set up),
    // so log the real reason -- never the token -- instead of hiding it.
    if (!String(error?.code || "").startsWith("auth/")) {
      console.error("[auth] Could not verify ID token:", error?.message || error);
    }
    throw new AuthError("Invalid or expired authentication token.", 401);
  }
  if (requireVerifiedEmail && decoded.email_verified !== true) {
    throw new AuthError("Please verify your email address before continuing.", 403);
  }
  return decoded;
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
  // Checked on every request, so a suspension takes effect immediately
  // (not only once the user's current sign-in token expires).
  if (mongoUser.suspended) {
    throw new AuthError("This account has been suspended. Please contact support.", 403);
  }
  return { uid: decoded.uid, email: decoded.email, mongoUser };
}

/**
 * For public routes that behave slightly differently for a signed-in caller
 * (e.g. "is this hold mine?"). Returns the decoded token, or null when the
 * request carries no token or an invalid/expired one -- an anonymous caller
 * always gets the least-privileged view, so treating a bad token as
 * anonymous never grants anything extra.
 */
export async function getOptionalToken(request) {
  if (!request.headers.get("authorization")) return null;
  try {
    return await authenticateRequest(request);
  } catch {
    return null;
  }
}

/**
 * Like getOptionalToken(), but also loads the MongoDB user so callers can
 * check the caller's role. Returns { uid, email, mongoUser } or null.
 */
export async function getOptionalUser(request) {
  const decoded = await getOptionalToken(request);
  if (!decoded) return null;
  await connectToDatabase();
  const mongoUser = await User.findOne({ uid: decoded.uid });
  if (!mongoUser || mongoUser.suspended) return null;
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
