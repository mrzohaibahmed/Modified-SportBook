import mongoose from "mongoose";

const recommendedSlotSchema = new mongoose.Schema(
  {
    startTime: { type: String, required: true },
    court: { type: Number },
    score: { type: Number },
  },
  { _id: false }
);

const chosenSlotSchema = new mongoose.Schema(
  {
    startTime: { type: String, required: true },
    court: { type: Number, required: true },
    score: { type: Number },
    factors: {
      history: { type: Number },
      peak: { type: Number },
      weather: { type: Number },
      availability: { type: Number },
    },
  },
  { _id: false }
);

const recommendationInteractionSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true, index: true },
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true, index: true },
    date: { type: String, required: true, index: true },
    action: {
      type: String,
      enum: ["shown", "selected", "booked", "ignored", "feedback"],
      required: true,
      index: true,
    },
    recommendedSlots: { type: [recommendedSlotSchema], default: [] },
    chosenSlot: { type: chosenSlotSchema },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

recommendationInteractionSchema.index({ createdAt: -1 });
recommendationInteractionSchema.index({ playerId: 1, groundId: 1, date: 1, action: 1 });

export default mongoose.models.RecommendationInteraction ||
  mongoose.model("RecommendationInteraction", recommendationInteractionSchema);
