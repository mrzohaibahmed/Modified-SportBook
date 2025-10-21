// app/api/test-db/route.js
import { connectToDatabase } from "@/lib/mongodb";

export async function GET() {
  try {
    await connectToDatabase();
    return new Response("✅ Connected to MongoDB Atlas successfully!", { status: 200 });
  } catch (error) {
    console.error("Test DB connect failed:", error);
    return new Response("❌ Failed to connect to MongoDB", { status: 500 });
  }
}
