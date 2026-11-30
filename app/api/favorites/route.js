import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Ground from "@/models/Ground";
import { requireUser, AuthError } from "@/lib/auth/server-auth";

// GET /api/favorites?uid=<userUid>
export async function GET(request) {
  try {
    const { mongoUser } = await requireUser(request);
    await connectToDatabase();

    const user = await User.findOne({ _id: mongoUser._id }).populate('favoriteGrounds').lean();
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    // Transform to UI format
    const favoriteGrounds = user.favoriteGrounds.map(ground => ({
      id: ground._id,
      name: ground.name,
      description: ground.description,
      address: ground.address,
      price: ground.pricePerHour,
      sportType: ground.sportType,
      courts: ground.numberOfCourts,
      images: ground.images || ["/placeholder.svg"],
      rating: ground.rating || 0,
      isFavorite: true,
    }));

    return NextResponse.json(favoriteGrounds, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error fetching favorites:", error);
    return NextResponse.json(
      { message: "Failed to fetch favorites" },
      { status: 500 }
    );
  }
}

// POST /api/favorites - Add ground to favorites
export async function POST(request) {
  try {
    const { mongoUser } = await requireUser(request);
    await connectToDatabase();

    const body = await request.json();
    const { groundId } = body;

    if (!groundId) {
      return NextResponse.json({ message: "Ground ID is required" }, { status: 400 });
    }
    if (typeof groundId !== "string" || !mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "Invalid ground ID" }, { status: 400 });
    }

    // Verify ground exists
    const ground = await Ground.findById(groundId);
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Add to favorites (MongoDB will handle duplicates)
    await User.findByIdAndUpdate(
      mongoUser._id,
      { $addToSet: { favoriteGrounds: groundId } },
      { new: true }
    );

    return NextResponse.json({ message: "Ground added to favorites" }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error adding favorite:", error);
    return NextResponse.json(
      { message: "Failed to add favorite" },
      { status: 500 }
    );
  }
}

// DELETE /api/favorites - Remove ground from favorites
export async function DELETE(request) {
  try {
    const { mongoUser } = await requireUser(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");

    if (!groundId) {
      return NextResponse.json({ message: "Ground ID is required" }, { status: 400 });
    }
    if (!mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "Invalid ground ID" }, { status: 400 });
    }

    await User.findByIdAndUpdate(
      mongoUser._id,
      { $pull: { favoriteGrounds: groundId } },
      { new: true }
    );

    return NextResponse.json({ message: "Ground removed from favorites" }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error removing favorite:", error);
    return NextResponse.json(
      { message: "Failed to remove favorite" },
      { status: 500 }
    );
  }
}