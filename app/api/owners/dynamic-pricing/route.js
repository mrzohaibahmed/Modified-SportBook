import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";

// POST /api/owners/dynamic-pricing
// Body: { enabled: boolean }
// Always updates the CALLER's own setting; a uid in the body is ignored.
export async function POST(request) {
  try {
    const { mongoUser } = await requireOwner(request);
    const body = await request.json().catch(() => ({}));
    const { enabled } = body;

    if (typeof enabled !== "boolean") {
      return NextResponse.json(
        { message: "enabled (boolean) is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findByIdAndUpdate(
      mongoUser._id,
      { dynamicPricingEnabled: enabled },
      { new: true }
    ).lean();

    return NextResponse.json(
      {
        message: "Dynamic pricing setting updated",
        dynamicPricingEnabled: user.dynamicPricingEnabled,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error updating dynamic pricing:", error);
    return NextResponse.json(
      { message: "Failed to update dynamic pricing" },
      { status: 500 }
    );
  }
}
