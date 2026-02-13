import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";

// POST /api/owners/dynamic-pricing
// Body: { uid: string, enabled: boolean }
export async function POST(request) {
  try {
    const { uid, enabled } = await request.json();

    if (!uid || typeof enabled !== "boolean") {
      return NextResponse.json(
        { message: "uid and enabled (boolean) are required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOneAndUpdate(
      { uid, role: "owner" },
      { dynamicPricingEnabled: enabled },
      { new: true }
    ).lean();

    if (!user) {
      return NextResponse.json(
        { message: "Owner not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        message: "Dynamic pricing setting updated",
        dynamicPricingEnabled: user.dynamicPricingEnabled,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error updating dynamic pricing:", error);
    return NextResponse.json(
      { message: "Failed to update dynamic pricing", error: error.message },
      { status: 500 }
    );
  }
}

