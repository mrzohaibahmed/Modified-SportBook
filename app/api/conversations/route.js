import { NextResponse } from "next/server"
import mongoose from "mongoose"
import { connectToDatabase } from "@/lib/mongodb"
import Conversation from "@/models/Conversation"
import Booking from "@/models/Booking"
import User from "@/models/User"
import { canChatForBookingStatus } from "@/lib/chat-utils"
import { requireUser, AuthError } from "@/lib/auth/server-auth"

async function enrichConversation(conv) {
  return {
    id: String(conv._id),
    bookingId: String(conv.bookingId),
    playerId: conv.playerId,
    ownerId: conv.ownerId,
    groundId: String(conv.groundId),
    groundName: conv.groundName,
    bookingDate: conv.bookingDate,
    playerName: conv.playerName,
    ownerName: conv.ownerName,
    lastMessageText: conv.lastMessageText,
    lastMessageAt: conv.lastMessageAt,
    playerUnreadCount: conv.playerUnreadCount || 0,
    ownerUnreadCount: conv.ownerUnreadCount || 0,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
  }
}

async function getOrCreateConversation(bookingId, userId) {
  const booking = await Booking.findById(bookingId).lean()
  if (!booking) {
    return { error: "Booking not found", status: 404 }
  }

  if (!canChatForBookingStatus(booking.status)) {
    return {
      error: "Messaging is only available for confirmed or completed bookings",
      status: 400,
    }
  }

  const isPlayer = booking.playerId === userId
  const isOwner = booking.ownerId === userId
  if (!isPlayer && !isOwner) {
    return { error: "You are not a participant in this booking", status: 403 }
  }

  let conversation = await Conversation.findOne({ bookingId: booking._id })
  if (!conversation) {
    const [playerUser, ownerUser] = await Promise.all([
      User.findOne({ uid: booking.playerId }).lean(),
      User.findOne({ uid: booking.ownerId }).lean(),
    ])

    conversation = await Conversation.create({
      bookingId: booking._id,
      playerId: booking.playerId,
      ownerId: booking.ownerId,
      groundId: booking.groundId,
      groundName: booking.groundName,
      bookingDate: booking.date,
      playerName: playerUser?.name || "Player",
      ownerName: ownerUser?.name || "Owner",
    })
  }

  return { conversation }
}

// GET /api/conversations?playerId= | ?ownerId= | ?bookingId=&userId=
// The party (playerId/ownerId/userId) is always the verified caller -- never
// a client-supplied id -- so nobody can list or open another party's chats.
export async function GET(request) {
  try {
    const { uid } = await requireUser(request)
    await connectToDatabase()
    const { searchParams } = new URL(request.url)
    const bookingId = searchParams.get("bookingId")
    const wantsList = searchParams.get("playerId") || searchParams.get("ownerId")

    if (bookingId && !wantsList) {
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 })
      }
      const result = await getOrCreateConversation(bookingId, uid)
      if (result.error) {
        return NextResponse.json({ message: result.error }, { status: result.status })
      }
      return NextResponse.json(await enrichConversation(result.conversation.toObject()), {
        status: 200,
      })
    }

    const conversations = await Conversation.find({
      $or: [{ playerId: uid }, { ownerId: uid }],
    })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean()

    return NextResponse.json(
      await Promise.all(conversations.map((c) => enrichConversation(c))),
      { status: 200 }
    )
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status })
    }
    console.error("Error fetching conversations:", error)
    return NextResponse.json(
      { message: "Failed to fetch conversations" },
      { status: 500 }
    )
  }
}

// POST /api/conversations { bookingId }
export async function POST(request) {
  try {
    const { uid } = await requireUser(request)
    await connectToDatabase()
    const body = await request.json()
    const { bookingId } = body

    if (!bookingId) {
      return NextResponse.json({ message: "bookingId is required" }, { status: 400 })
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 })
    }

    const result = await getOrCreateConversation(bookingId, uid)
    if (result.error) {
      return NextResponse.json({ message: result.error }, { status: result.status })
    }

    return NextResponse.json(await enrichConversation(result.conversation.toObject()), {
      status: 201,
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status })
    }
    console.error("Error creating conversation:", error)
    return NextResponse.json(
      { message: "Failed to create conversation" },
      { status: 500 }
    )
  }
}
