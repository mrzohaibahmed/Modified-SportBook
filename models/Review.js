import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
    playerId: { type: String, required: true },
    playerName: { type: String },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
  },
  { timestamps: true }
);

reviewSchema.index({ bookingId: 1 }, { unique: true });
reviewSchema.index({ groundId: 1 });
reviewSchema.index({ playerId: 1 });

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
