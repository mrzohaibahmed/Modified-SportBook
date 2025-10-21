import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true }, // Firebase UID of player
    ownerId: { type: String, required: true }, // Firebase UID of ground owner
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true },
    groundName: { type: String, required: true },
    groundImage: { type: String },
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    court: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["pending", "confirmed", "completed", "cancelled"], default: "confirmed" },
    totalPrice: { type: Number, required: true },
  },
  { timestamps: true }
);

bookingSchema.index({ groundId: 1, date: 1, startTime: 1, court: 1 }, { unique: true });
bookingSchema.index({ playerId: 1, date: -1 });
bookingSchema.index({ ownerId: 1, date: -1 });

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

