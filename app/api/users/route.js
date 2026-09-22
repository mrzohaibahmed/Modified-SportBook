// app/api/users/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Stripe from "stripe";
import { authenticateRequest, requireAdmin, AuthError } from "@/lib/auth/server-auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// "admin" is deliberately excluded -- it can never be self-assigned through
// signup. Promoting a user to admin must happen through a separate
// admin-only action (not implemented yet).
const VALID_ROLES = ["player", "owner"];

function normalizeEmail(email) {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(req) {
  try {
    const { allowed, retryAfterSeconds } = checkRateLimit(req, "users-create", {
      limit: 10,
      windowMs: 60 * 60 * 1000, // 10 account syncs/creations per hour per IP
    });
    if (!allowed) return rateLimitResponse(retryAfterSeconds);

    // Identity comes from the verified Firebase token, never the request
    // body -- this is what closes both the role-escalation and the
    // uid-reassignment/account-hijack issues this route used to have.
    const decoded = await authenticateRequest(req);
    const uid = decoded.uid;

    const body = await req.json();
    let { name, role, cnic, cnicFrontImage, cnicBackImage } = body;

    const email = normalizeEmail(decoded.email);
    if (!email) {
      return new Response(JSON.stringify({ message: "email is required" }), { status: 400 });
    }
    if (!VALID_ROLES.includes(role)) {
      role = "player";
    }
    if (typeof name !== "string") name = "";
    if (typeof cnic !== "string") cnic = "";
    if (typeof cnicFrontImage !== "string") cnicFrontImage = "";
    if (typeof cnicBackImage !== "string") cnicBackImage = "";

    await connectToDatabase();

    let user = await User.findOne({ uid });
    if (user) {
      return new Response(JSON.stringify(user), { status: 200 });
    }

    user = await User.findOne({ email });
    if (!user) {
      user = await User.findOne({
        email: new RegExp(`^${escapeRegex(email)}$`, "i"),
      });
    }

    if (user) {
      if (user.uid !== uid) {
        user = await User.findOneAndUpdate(
          { _id: user._id },
          { $set: { uid, email, name: name || user.name || "" } },
          { new: true, runValidators: true }
        );
      }
      return new Response(JSON.stringify(user), { status: 200 });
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
    user = await User.create(userData);
    return new Response(JSON.stringify(user), { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status });
    }
    console.error("POST /api/users error:", error);
    const message =
      error?.code === 11000
        ? "An account with this email already exists. Try logging in or use a different email."
        : "Failed to save user";
    return new Response(JSON.stringify({ message }), { status: 500 });
  }
}

// Admin-only directory listing -- exposes CNIC and Stripe account fields,
// so it must never be reachable by a non-admin caller.
export async function GET(req) {
  try {
    await requireAdmin(req);
    await connectToDatabase();
    const users = await User.find().limit(50).lean();
    return new Response(JSON.stringify(users), { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status });
    }
    console.error("GET /api/users error:", error);
    return new Response(JSON.stringify({ message: "Failed to load users" }), { status: 500 });
  }
}
