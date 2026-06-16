// models/User.js
import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, index: true }, // Firebase UID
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
