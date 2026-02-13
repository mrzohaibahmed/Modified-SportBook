// app/api/users/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Stripe from "stripe";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

export async function POST(req) {
  try {
    const body = await req.json();
    const { uid, name, email, role } = body;

    await connectToDatabase();

    let user = await User.findOne({ email });

    if (!user) {
      let stripeAccountId = null;

      // If this is an owner, auto-create a Stripe Connect account for them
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

      user = await User.create({ uid, name, email, role, stripeAccountId });
      return new Response(JSON.stringify(user), { status: 201 });
    }

    return new Response(JSON.stringify(user), { status: 200 });
  } catch (error) {
    console.error("POST /api/users error:", error);
    return new Response(JSON.stringify({ message: error.message }), { status: 500 });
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
