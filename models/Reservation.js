import mongoose from "mongoose";

/**
 * One document represents one held slot.
 * We intentionally keep it 1-slot-per-doc so we can enforce a strict unique index
 * on (groundId, date, startTime, court) to prevent double-holds.
 *
 * Expiration:
 * - `expiresAt` has a TTL index so abandoned holds auto-release.
 * - API also proactively deletes expired holds before creating new ones.
 */
const reservationSchema = new mongoose.Schema(
  {
    reservationGroupId: { type: String, required: true, index: true },
    playerId: { type: String, required: true, index: true }, // Firebase UID
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    court: { type: Number, required: true, min: 1 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Strict conflict prevention: only one active reservation per slot.
reservationSchema.index(
  { groundId: 1, date: 1, startTime: 1, court: 1 },
  { unique: true }
);

// Auto-expire reservations when expiresAt is reached.
reservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.Reservation || mongoose.model("Reservation", reservationSchema);

