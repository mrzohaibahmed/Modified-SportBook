import { NextResponse } from "next/server"
import mongoose from "mongoose"
import { connectToDatabase } from "@/lib/mongodb"
import Conversation from "@/models/Conversation"
import Message from "@/models/Message"
import { requireUser, AuthError } from "@/lib/auth/server-auth"
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit"

function serializeMessage(msg) {
  return {
    id: String(msg._id),
    conversationId: String(msg.conversationId),
    senderId: msg.senderId,
    senderRole: msg.senderRole,
    text: msg.text,
    readByRecipient: msg.readByRecipient,
    createdAt: msg.createdAt,
    updatedAt: msg.updatedAt,
  }
}

// GET /api/messages?conversationId=&markRead=true
export async function GET(request) {
  try {
    const { uid: userId } = await requireUser(request)
    await connectToDatabase()
    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get("conversationId")
    const markRead = searchParams.get("markRead") === "true"

    if (!conversationId) {
      return NextResponse.json({ message: "conversationId is required" }, { status: 400 })
    }

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json({ message: "Invalid conversation ID" }, { status: 400 })
    }

    const conversation = await Conversation.findById(conversationId).lean()
    if (!conversation) {
      return NextResponse.json({ message: "Conversation not found" }, { status: 404 })
    }

    const isPlayer = conversation.playerId === userId
    const isOwner = conversation.ownerId === userId
    if (!isPlayer && !isOwner) {
      return NextResponse.json({ message: "Access denied" }, { status: 403 })
    }

    const messages = await Message.find({ conversationId })
      .sort({ createdAt: 1 })
      .lean()

    if (markRead) {
      await Message.updateMany(
        {
          conversationId,
          senderId: { $ne: userId },
          readByRecipient: false,
        },
        { $set: { readByRecipient: true } }
      )

      const unreadField = isPlayer ? "playerUnreadCount" : "ownerUnreadCount"
      await Conversation.findByIdAndUpdate(conversationId, { $set: { [unreadField]: 0 } })
    }

    return NextResponse.json(messages.map(serializeMessage), { status: 200 })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status })
    }
    console.error("Error fetching messages:", error)
    return NextResponse.json(
      { message: "Failed to fetch messages" },
      { status: 500 }
    )
  }
}

// POST /api/messages { conversationId, text }
export async function POST(request) {
  try {
    const { uid: senderId } = await requireUser(request)
    const limited = await checkRateLimit(request, "messages-send", {
      limit: 30,
      windowMs: 60 * 1000,
      identifier: senderId,
    })
    if (!limited.allowed) return rateLimitResponse(limited.retryAfterSeconds)
    await connectToDatabase()
    const body = await request.json()
    const { conversationId, text } = body

    if (!conversationId || !String(text || "").trim()) {
      return NextResponse.json(
        { message: "conversationId and text are required" },
        { status: 400 }
      )
    }

    const trimmedText = String(text).trim()
    if (trimmedText.length > 2000) {
      return NextResponse.json(
        { message: "Message must be 2000 characters or less" },
        { status: 400 }
      )
    }

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json({ message: "Invalid conversation ID" }, { status: 400 })
    }

    const conversation = await Conversation.findById(conversationId)
    if (!conversation) {
      return NextResponse.json({ message: "Conversation not found" }, { status: 404 })
    }

    let senderRole = null
    if (conversation.playerId === senderId) senderRole = "player"
    if (conversation.ownerId === senderId) senderRole = "owner"

    if (!senderRole) {
      return NextResponse.json({ message: "Access denied" }, { status: 403 })
    }

    const message = await Message.create({
      conversationId,
      senderId,
      senderRole,
      text: trimmedText,
      readByRecipient: false,
    })

    const now = new Date()
    conversation.lastMessageText = trimmedText
    conversation.lastMessageAt = now
    if (senderRole === "player") {
      conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 1
    } else {
      conversation.playerUnreadCount = (conversation.playerUnreadCount || 0) + 1
    }
    await conversation.save()

    return NextResponse.json(serializeMessage(message.toObject()), { status: 201 })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status })
    }
    console.error("Error sending message:", error)
    return NextResponse.json(
      { message: "Failed to send message" },
      { status: 500 }
    )
  }
}
