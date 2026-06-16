import mongoose from "mongoose"

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    senderId: { type: String, required: true },
    senderRole: { type: String, enum: ["player", "owner"], required: true },
    text: { type: String, required: true, maxlength: 2000, trim: true },
    readByRecipient: { type: Boolean, default: false },
  },
  { timestamps: true }
)

messageSchema.index({ conversationId: 1, createdAt: 1 })

export default mongoose.models.Message || mongoose.model("Message", messageSchema)
