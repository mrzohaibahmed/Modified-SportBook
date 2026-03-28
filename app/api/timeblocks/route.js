import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import TimeBlock from "@/models/TimeBlock";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";

// GET /api/timeblocks?groundId=<groundId>&date=<date>
export async function GET(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");
    const date = searchParams.get("date");
    const ownerId = searchParams.get("ownerId");

    const query = {};
    if (groundId) query.groundId = groundId;
    if (date) query.date = date;
    if (ownerId) query.ownerId = ownerId;
    query.isActive = true; // Only get active blocks

    const timeBlocks = await TimeBlock.find(query).lean();
    return NextResponse.json(timeBlocks, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching time blocks:", error);
    return NextResponse.json(
      { message: "Failed to fetch time blocks", error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/timeblocks - Create a new time block
export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
      groundId,
      ownerId,
      date,
      startTime,
      endTime,
      court,
      reason,
    } = body;

    if (!groundId || !ownerId || !date || !startTime || !endTime || !court || !reason) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify ground exists and owner matches
    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    if (ground.ownerId !== ownerId) {
      return NextResponse.json(
        { message: "Unauthorized: You can only block time for your own grounds" },
        { status: 403 }
      );
    }

    // Check for existing block at same time/court
    const existingBlock = await TimeBlock.findOne({
      groundId,
      date,
      startTime,
      court,
      isActive: true,
    });

    if (existingBlock) {
      return NextResponse.json(
        { message: "Time slot is already blocked" },
        { status: 409 }
      );
    }

    const existingBooking = await Booking.findOne({
      groundId,
      date,
      status: { $in: ["confirmed", "pending"] },
      $or: [
        { slots: { $elemMatch: { startTime, endTime, court } } },
        { startTime, endTime, court },
      ],
    }).lean();

    if (existingBooking) {
      return NextResponse.json(
        { message: "Cannot block a slot that is already booked" },
        { status: 409 }
      );
    }

    const timeBlock = await TimeBlock.create({
      groundId,
      ownerId,
      date,
      startTime,
      endTime,
      court,
      reason,
    });

    return NextResponse.json(
      { message: "Time block created successfully", timeBlock },
      { status: 201 }
    );
  } catch (error) {
    console.error("❌ Error creating time block:", error);
    return NextResponse.json(
      { message: "Failed to create time block", error: error.message },
      { status: 500 }
    );
  }
}

// PUT /api/timeblocks - Update a time block
export async function PUT(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { message: "Time block ID is required" },
        { status: 400 }
      );
    }

    const updatedTimeBlock = await TimeBlock.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updatedTimeBlock) {
      return NextResponse.json(
        { message: "Time block not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Time block updated successfully", timeBlock: updatedTimeBlock },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error updating time block:", error);
    return NextResponse.json(
      { message: "Failed to update time block", error: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/timeblocks?id=<id>
export async function DELETE(request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Time block ID is required" },
        { status: 400 }
      );
    }

    const deletedTimeBlock = await TimeBlock.findByIdAndDelete(id);

    if (!deletedTimeBlock) {
      return NextResponse.json(
        { message: "Time block not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Time block deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error deleting time block:", error);
    return NextResponse.json(
      { message: "Failed to delete time block", error: error.message },
      { status: 500 }
    );
  }
}
