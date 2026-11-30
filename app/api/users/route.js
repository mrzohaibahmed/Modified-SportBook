// app/api/users/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Stripe from "stripe";
import { getAdminAuth } from "@/lib/firebase-admin";
import { authenticateRequest, requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isDataUrl, isOwnCnicPath } from "@/lib/file-utils";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// "admin" is deliberately excluded -- it can never be self-assigned through
// signup. Promoting a user to admin must happen through a separate
// admin-only action (not implemented yet).
const VALID_ROLES = ["player", "owner"];

// The signup form caps each CNIC photo at 1.5 MB; base64 adds ~37%.
const MAX_CNIC_IMAGE_CHARS = 2_200_000;
const MAX_NAME_CHARS = 100;
const MAX_CNIC_CHARS = 20;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function normalizeEmail(email) {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** True when `uid` no longer exists in Firebase Auth (account was deleted). */
async function firebaseAccountIsGone(uid) {
  try {
    await getAdminAuth().getUser(uid);
    return false;
  } catch (error) {
    if (error?.code === "auth/user-not-found") return true;
    throw error;
  }
}

// POST /api/users
// Creates (or returns) the MongoDB profile for the signed-in Firebase user.
// Called at signup -- before the email is verified -- so the role and owner
// verification documents are stored server-side immediately instead of
// waiting in one browser's localStorage until first login.
export async function POST(req) {
  try {
    const { allowed, retryAfterSeconds } = await checkRateLimit(req, "users-create", {
      limit: 10,
      windowMs: 60 * 60 * 1000, // 10 account syncs/creations per hour per IP
    });
    if (!allowed) return rateLimitResponse(retryAfterSeconds);

    // Identity comes from the verified Firebase token, never the request
    // body -- this is what closes both the role-escalation and the
    // uid-reassignment/account-hijack issues this route used to have.
    // Creation is the one action allowed before email verification.
    const decoded = await authenticateRequest(req, { requireVerifiedEmail: false });
    const uid = decoded.uid;
    const emailVerified = decoded.email_verified === true;

    const body = await req.json().catch(() => ({}));
    const role = VALID_ROLES.includes(body.role) ? body.role : "player";
    const name = text(body.name, MAX_NAME_CHARS);
    const cnic = text(body.cnic, MAX_CNIC_CHARS);
    const cnicFrontImage = typeof body.cnicFrontImage === "string" ? body.cnicFrontImage : "";
    const cnicBackImage = typeof body.cnicBackImage === "string" ? body.cnicBackImage : "";

    // CNIC photos are private Firebase Storage paths under the caller's own
    // folder. (Older clients sent inline base64 images; still accepted,
    // size-capped.) Anything else -- e.g. a path in someone else's folder --
    // is rejected.
    for (const value of [cnicFrontImage, cnicBackImage]) {
      if (!value) continue;
      if (isDataUrl(value)) {
        if (value.length > MAX_CNIC_IMAGE_CHARS) {
          return json({ message: "CNIC images must be smaller than 1.5 MB each." }, 413);
        }
      } else if (!isOwnCnicPath(value, uid)) {
        return json({ message: "Invalid CNIC image upload." }, 400);
      }
    }

    const email = normalizeEmail(decoded.email);
    if (!email) {
      return json({ message: "email is required" }, 400);
    }

    await connectToDatabase();

    let user = await User.findOne({ uid });
    if (user) {
      return json(user, 200);
    }

    user = await User.findOne({ email });
    if (!user) {
      user = await User.findOne({
        email: new RegExp(`^${escapeRegex(email)}$`, "i"),
      });
    }

    if (user) {
      // A profile with this email already belongs to a different Firebase
      // account. Re-linking it is only legitimate when the caller has
      // proven they own the inbox AND the old Firebase account was deleted
      // (e.g. the user re-registered). Otherwise anyone who created an
      // unverified Firebase account with someone else's email could take
      // over that person's profile -- including an admin's.
      const mayRelink = emailVerified && (await firebaseAccountIsGone(user.uid));
      if (!mayRelink) {
        return json(
          { message: "An account with this email already exists. Try logging in or resetting your password." },
          409
        );
      }
      user = await User.findOneAndUpdate(
        { _id: user._id },
        { $set: { uid, email, name: name || user.name || "" } },
        { new: true, runValidators: true }
      );
      return json(user, 200);
    }

    let stripeAccountId = null;

    if (role === "owner") {
      if (!stripe) {
        console.warn("Stripe not configured. Skipping Connect account creation.");
      } else {
        try {
          const account = await stripe.accounts.create({
            type: "express",
            email,
            business_type: "individual",
            capabilities: {
              card_payments: { requested: true },
              transfers: { requested: true },
            },
          });
          stripeAccountId = account.id;
        } catch (stripeError) {
          console.error("Error creating Stripe Connect account:", stripeError);
        }
      }
    }

    const userData = { uid, name, email, role, stripeAccountId };
    if (role === "owner") {
      userData.cnic = cnic;
      userData.cnicFrontImage = cnicFrontImage;
      userData.cnicBackImage = cnicBackImage;
    }

    try {
      user = await User.create(userData);
    } catch (createError) {
      // Two concurrent signup calls for the same uid: return the winner.
      if (createError?.code === 11000) {
        const existing = await User.findOne({ uid });
        if (existing) return json(existing, 200);
      }
      throw createError;
    }
    return json(user, 201);
  } catch (error) {
    if (error instanceof AuthError) {
      return json({ message: error.message }, error.status);
    }
    console.error("POST /api/users error:", error);
    const message =
      error?.code === 11000
        ? "An account with this email already exists. Try logging in or use a different email."
        : "Failed to save user";
    return json({ message }, 500);
  }
}

// Admin-only directory listing -- exposes CNIC and Stripe account fields,
// so it must never be reachable by a non-admin caller.
export async function GET(req) {
  try {
    await requireAdmin(req);
    await connectToDatabase();
    const users = await User.find().limit(50).lean();
    return json(users, 200);
  } catch (error) {
    if (error instanceof AuthError) {
      return json({ message: error.message }, error.status);
    }
    console.error("GET /api/users error:", error);
    return json({ message: "Failed to load users" }, 500);
  }
}
