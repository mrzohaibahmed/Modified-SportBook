// app/api/users/route.js
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(req) {
  try {
    const body = await req.json();
    const { uid, name, email, role } = body;

    await connectToDatabase();

    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ uid, name, email, role });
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
