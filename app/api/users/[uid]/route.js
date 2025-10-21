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
