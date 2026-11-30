import mongoose from "mongoose";

/**
 * One Stripe Checkout attempt. Holds everything needed to turn a paid
 * session into a Booking, so Stripe metadata only has to carry this
 * document's id (Stripe caps each metadata value at 500 characters, which
 * multi-slot bookings and long special requests used to exceed).
 *
 * Kept permanently as a payment record -- no TTL.
 */
const orderItemSchema = new mongoose.Schema(
  {
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    court: { type: Number, required: true, min: 1 },
    pricePerHour: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const checkoutOrderSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true },
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: "Ground", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (Asia/Karachi)
    reservationGroupId: { type: String, required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    meta: {
      playerName: { type: String, default: "" },
      playerEmail: { type: String, default: "" },
      specialRequests: { type: String, default: "" },
    },
    currency: { type: String, default: "pkr" },
    amount: { type: Number, required: true }, // smallest currency unit (paisa)
    totalPricePkr: { type: Number, required: true },
    platformFee: { type: Number, required: true }, // paisa
    ownerStripeAccountId: { type: String },
    stripeSessionId: { type: String },
    paymentIntentId: { type: String },
    status: {
      type: String,
      enum: ["open", "completed", "expired", "superseded", "refunded"],
      default: "open",
      index: true,
    },
    expiresAt: { type: Date },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    refundId: { type: String },
    failureCode: { type: String },
  },
  { timestamps: true }
);

checkoutOrderSchema.index({ stripeSessionId: 1 }, { unique: true, sparse: true });
checkoutOrderSchema.index({ playerId: 1, reservationGroupId: 1, status: 1 });

export default mongoose.models.CheckoutOrder ||
  mongoose.model("CheckoutOrder", checkoutOrderSchema);
