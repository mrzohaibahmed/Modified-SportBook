// app/api/users/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Stripe from "stripe";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

const VALID_ROLES = ["player", "owner", "admin"];

function normalizeEmail(email) {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(req) {
  try {
    const body = await req.json();
    let { uid, name, email, role, cnic, cnicFrontImage, cnicBackImage } = body;

    if (!uid || typeof uid !== "string") {
      return new Response(JSON.stringify({ message: "uid is required" }), { status: 400 });
    }
    email = normalizeEmail(email);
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
    console.error("POST /api/users error:", error);
    const message =
      error?.code === 11000
        ? "An account with this email already exists. Try logging in or use a different email."
        : error?.message || "Failed to save user";
    return new Response(JSON.stringify({ message }), { status: 500 });
  }
}

export async function GET() {
  try {
    await connectToDatabase();
    const users = await User.find().limit(50).lean();
    return new Response(JSON.stringify(users), { status: 200 });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return new Response(JSON.stringify({ message: error.message }), { status: 500 });
  }
}
