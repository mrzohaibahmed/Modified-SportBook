// lib/mongodb.js
import mongoose from "mongoose";

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

export async function connectToDatabase() {
  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI || typeof MONGODB_URI !== "string" || !MONGODB_URI.trim()) {
    throw new Error(
      "MONGODB_URI is missing. Create .env.local in the project root and set MONGODB_URI to your MongoDB Atlas connection string."
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI.trim()).then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    console.error("MongoDB connection failed:", err?.message || err);
    throw err;
  }

  return cached.conn;
}
