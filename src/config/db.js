import "dotenv/config";
import mongoose from "mongoose";

export async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: "bingo" });
  console.log("MongoDB connected");
}
