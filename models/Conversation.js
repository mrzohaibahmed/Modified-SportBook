import mongoose from "mongoose"

const conversationSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
    },
    playerId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    groundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ground",
      required: true,
    },
    groundName: { type: String, required: true },
    bookingDate: { type: String },
    playerName: { type: String, default: "Player" },
    ownerName: { type: String, default: "Owner" },
    lastMessageText: { type: String, default: "" },
    lastMessageAt: { type: Date },
    playerUnreadCount: { type: Number, default: 0 },
    ownerUnreadCount: { type: Number, default: 0 },
  },
  { timestamps: true }
)

conversationSchema.index({ ownerId: 1, lastMessageAt: -1 })
conversationSchema.index({ playerId: 1, lastMessageAt: -1 })

export default mongoose.models.Conversation ||
  mongoose.model("Conversation", conversationSchema)
