// models/User.js
import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, index: true }, // Firebase UID
    name: { type: String },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ["player", "owner", "admin"], default: "player" },
    favoriteGrounds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Ground" }], // Array of ground IDs
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
