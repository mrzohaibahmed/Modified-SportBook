import mongoose from "mongoose";

// Subdocument for individual time slots
const slotSchema = new mongoose.Schema({
  startTime: { type: String, required: true }, // HH:mm
  endTime: { type: String, required: true }, // HH:mm
  court: { type: Number, required: true, min: 1 },
}, { _id: false });

const bookingSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true }, // Firebase UID of player
    ownerId: { type: String, required: true }, // Firebase UID of ground owner
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true },
    groundName: { type: String, required: true },
    groundImage: { type: String },
    groundLatitude: { type: Number },
    groundLongitude: { type: Number },
    date: { type: String, required: true }, // YYYY-MM-DD
    slots: { type: [slotSchema], required: true }, // Array of time slots
    status: { type: String, enum: ["pending", "confirmed", "completed", "cancelled"], default: "confirmed" },
    totalPrice: { type: Number, required: true },
    // Stripe payment intent id for idempotency and reconciliation
    paymentIntentId: { type: String },
    checkoutOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "CheckoutOrder" },
    // Cancellation / refund bookkeeping
    cancelledAt: { type: Date },
    cancelledBy: { type: String }, // Firebase UID of whoever cancelled
    refundId: { type: String },
    refundStatus: { type: String },
    refundAmount: { type: Number }, // PKR
    refundedAt: { type: Date },
  },
  { timestamps: true }
);

// Index for availability checking (one index per slot)
bookingSchema.index({ groundId: 1, date: 1, "slots.startTime": 1, "slots.court": 1 });
bookingSchema.index({ playerId: 1, date: -1 });
bookingSchema.index({ ownerId: 1, date: -1 });
bookingSchema.index({ paymentIntentId: 1 }, { unique: true, sparse: true });

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

