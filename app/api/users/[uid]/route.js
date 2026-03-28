// app/api/users/[uid]/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export async function GET(req, { params }) {
  try {
    const { uid } = params;
    await connectToDatabase();
    const user = await User.findOne({ uid }).lean();
    if (!user) return new Response(JSON.stringify({ message: "User not found" }), { status: 404 });
    return new Response(JSON.stringify(user), { status: 200 });
  } catch (error) {
    console.error("GET /api/users/[uid] error:", error);
    return new Response(JSON.stringify({ message: error.message }), { status: 500 });
  }
}

/** Update profile fields that are allowed to change (name only; email is immutable here). */
export async function PATCH(req, { params }) {
  try {
    const { uid } = params;
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      return new Response(JSON.stringify({ message: "Name is required" }), { status: 400 });
    }

    await connectToDatabase();
    const updated = await User.findOneAndUpdate(
      { uid },
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return new Response(JSON.stringify({ message: "User not found" }), { status: 404 });
    }

    return new Response(JSON.stringify(updated), { status: 200 });
  } catch (error) {
    console.error("PATCH /api/users/[uid] error:", error);
    return new Response(JSON.stringify({ message: error.message }), { status: 500 });
  }
}
