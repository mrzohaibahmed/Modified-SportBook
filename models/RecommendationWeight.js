import mongoose from "mongoose";

const recommendationWeightSchema = new mongoose.Schema(
  {
    key: { type: String, default: "global-slot-recommendation", index: true },
    weights: {
      history: { type: Number, default: 0.45 },
      peak: { type: Number, default: 0.25 },
      weather: { type: Number, default: 0.2 },
      availability: { type: Number, default: 0.1 },
    },
    version: { type: Number, default: 1 },
    lastEvaluatedAt: { type: Date },
    notes: { type: String },
  },
  { timestamps: true }
);

recommendationWeightSchema.index({ key: 1, createdAt: -1 });

export default mongoose.models.RecommendationWeight ||
  mongoose.model("RecommendationWeight", recommendationWeightSchema);
