// models/User.js
import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    // Firebase UID -- unique: every route resolves "who is calling" by uid,
    // so two documents sharing one would make identity ambiguous.
    uid: { type: String, required: true, unique: true },
    name: { type: String },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ["player", "owner", "admin"], default: "player" },
    // Owner verification fields
    cnic: { type: String },
    cnicFrontImage: { type: String },
    cnicBackImage: { type: String },
    // Stripe Connect account ID for owners (used for 90/10 split payments)
    stripeAccountId: { type: String },
    // If true, apply dynamic pricing rules to all of this owner's grounds
    dynamicPricingEnabled: { type: Boolean, default: false },
    favoriteGrounds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Ground" }], // Array of ground IDs
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
