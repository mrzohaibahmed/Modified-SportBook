// app/api/test-db/route.js
// Diagnostic endpoint -- admin-only so it can't be used for unauthenticated
// reconnaissance on the backend's database dependency.
import { connectToDatabase } from "@/lib/mongodb";
import { requireAdmin, AuthError } from "@/lib/auth/server-auth";

export async function GET(request) {
  try {
    await requireAdmin(request);
    await connectToDatabase();
    return new Response("✅ Connected to MongoDB Atlas successfully!", { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return new Response(error.message, { status: error.status });
    }
    console.error("Test DB connect failed:", error);
    return new Response("❌ Failed to connect to MongoDB", { status: 500 });
  }
}
