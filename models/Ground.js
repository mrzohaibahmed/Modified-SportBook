import mongoose from "mongoose";

const groundSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, index: true }, // Firebase UID
  name: { type: String, required: true },
  description: { type: String },
  address: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  pricePerHour: { type: Number, required: true },
  numberOfCourts: { type: Number, default: 1 },
  sportType: { type: String, index: true, required: true },
  images: { type: [String], default: [] },
  businessRegistrationCertificate: { type: String },
  utilityBillCopy: { type: String },
  rating: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Update the updatedAt field before saving
groundSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.Ground || mongoose.model("Ground", groundSchema);
