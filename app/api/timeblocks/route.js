import { NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import TimeBlock from "@/models/TimeBlock";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import { requireOwner, AuthError } from "@/lib/auth/server-auth";
import { parseBody, objectIdSchema } from "@/lib/validate";

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "must be in HH:MM format");
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be in YYYY-MM-DD format");

const createTimeBlockSchema = z.object({
  groundId: objectIdSchema,
  date: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  court: z.coerce.number().int().min(1),
  reason: z.string().trim().min(1).max(300),
});

const updateTimeBlockSchema = z.object({
  id: objectIdSchema,
  date: dateSchema.optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
  court: z.coerce.number().int().min(1).optional(),
  reason: z.string().trim().min(1).max(300).optional(),
  isActive: z.boolean().optional(),
});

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
      { message: "Failed to fetch time blocks" },
      { status: 500 }
    );
  }
}

// POST /api/timeblocks - Create a new time block
export async function POST(request) {
  try {
    const { uid: ownerId } = await requireOwner(request);
    await connectToDatabase();

    const body = await request.json();
    const parsed = parseBody(createTimeBlockSchema, body);
    if (!parsed.ok) return parsed.response;
    const { groundId, date, startTime, endTime, court, reason } = parsed.data;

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
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error creating time block:", error);
    return NextResponse.json(
      { message: "Failed to create time block" },
      { status: 500 }
    );
  }
}

// Fields an owner may change on their own time block. groundId/ownerId are
// intentionally excluded so a block can never be reassigned to another
// ground or owner via this route.
const TIMEBLOCK_UPDATABLE_FIELDS = ["date", "startTime", "endTime", "court", "reason", "isActive"];

// PUT /api/timeblocks - Update a time block
export async function PUT(request) {
  try {
    const { uid } = await requireOwner(request);
    await connectToDatabase();

    const body = await request.json();
    const parsed = parseBody(updateTimeBlockSchema, body);
    if (!parsed.ok) return parsed.response;
    const { id, ...validatedFields } = parsed.data;

    const existing = await TimeBlock.findById(id).lean();
    if (!existing) {
      return NextResponse.json(
        { message: "Time block not found" },
        { status: 404 }
      );
    }
    if (existing.ownerId !== uid) {
      return NextResponse.json(
        { message: "You do not have permission to modify this time block." },
        { status: 403 }
      );
    }

    const updateData = {};
    for (const field of TIMEBLOCK_UPDATABLE_FIELDS) {
      if (validatedFields[field] !== undefined) updateData[field] = validatedFields[field];
    }

    const updatedTimeBlock = await TimeBlock.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    return NextResponse.json(
      { message: "Time block updated successfully", timeBlock: updatedTimeBlock },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error updating time block:", error);
    return NextResponse.json(
      { message: "Failed to update time block" },
      { status: 500 }
    );
  }
}

// DELETE /api/timeblocks?id=<id>
export async function DELETE(request) {
  try {
    const { uid } = await requireOwner(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Time block ID is required" },
        { status: 400 }
      );
    }

    const existing = await TimeBlock.findById(id).lean();
    if (!existing) {
      return NextResponse.json(
        { message: "Time block not found" },
        { status: 404 }
      );
    }
    if (existing.ownerId !== uid) {
      return NextResponse.json(
        { message: "You do not have permission to delete this time block." },
        { status: 403 }
      );
    }

    await TimeBlock.findByIdAndDelete(id);

    return NextResponse.json(
      { message: "Time block deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error deleting time block:", error);
    return NextResponse.json(
      { message: "Failed to delete time block" },
      { status: 500 }
    );
  }
}
