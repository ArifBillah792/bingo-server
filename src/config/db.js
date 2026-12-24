import "dotenv/config";
import mongoose from "mongoose";

export async function connectDB() {
  // 1 means already connected, so calling this twice is safe
  if (mongoose.connection.readyState === 1) return;

  await mongoose.connect(process.env.MONGODB_URI, { dbName: "bingo" });
  console.log("MongoDB connected");
}
