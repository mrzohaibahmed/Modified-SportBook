import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import Ground from "@/models/Ground";

// GET /api/favorites?uid=<userUid>
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid");

    if (!uid) {
      return NextResponse.json({ message: "User UID is required" }, { status: 400 });
    }

    const user = await User.findOne({ uid }).populate('favoriteGrounds').lean();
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
    console.error("❌ Error fetching favorites:", error);
    return NextResponse.json(
      { message: "Failed to fetch favorites", error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/favorites - Add ground to favorites
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { uid, groundId } = body;

    if (!uid || !groundId) {
      return NextResponse.json({ message: "User UID and Ground ID are required" }, { status: 400 });
    }

    // Verify ground exists
    const ground = await Ground.findById(groundId);
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Add to favorites (MongoDB will handle duplicates)
    const user = await User.findOneAndUpdate(
      { uid },
      { $addToSet: { favoriteGrounds: groundId } },
      { new: true }
    );

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Ground added to favorites" }, { status: 200 });
  } catch (error) {
    console.error("❌ Error adding favorite:", error);
    return NextResponse.json(
      { message: "Failed to add favorite", error: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/favorites - Remove ground from favorites
export async function DELETE(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid");
    const groundId = searchParams.get("groundId");

    if (!uid || !groundId) {
      return NextResponse.json({ message: "User UID and Ground ID are required" }, { status: 400 });
    }

    const user = await User.findOneAndUpdate(
      { uid },
      { $pull: { favoriteGrounds: groundId } },
      { new: true }
    );

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Ground removed from favorites" }, { status: 200 });
  } catch (error) {
    console.error("❌ Error removing favorite:", error);
    return NextResponse.json(
      { message: "Failed to remove favorite", error: error.message },
      { status: 500 }
    );
  }
}