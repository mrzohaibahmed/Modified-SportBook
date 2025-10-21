import mongoose from "mongoose";

const timeBlockSchema = new mongoose.Schema({
  groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true },
  ownerId: { type: String, required: true }, // Firebase UID of ground owner
  date: { type: String, required: true }, // YYYY-MM-DD format
  startTime: { type: String, required: true }, // HH:mm format
  endTime: { type: String, required: true }, // HH:mm format
  court: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true }, // Reason for blocking (maintenance, private event, etc.)
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Index for efficient queries
timeBlockSchema.index({ groundId: 1, date: 1, startTime: 1, court: 1 });
timeBlockSchema.index({ ownerId: 1, date: 1 });

// Update the updatedAt field before saving
timeBlockSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.TimeBlock || mongoose.model("TimeBlock", timeBlockSchema);
