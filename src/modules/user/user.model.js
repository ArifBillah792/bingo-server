import mongoose from "mongoose";
import { ROLES } from "../../lib/roles.js";

// Better Auth creates and owns the "users" collection.
// This model lets our own code read and update the same documents.
const userSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    phone: String,
    image: String,
    role: { type: String, enum: ROLES },
    isActive: Boolean,
    // Set when an admin gives a new password. Older login tokens stop working.
    tokensValidAfter: Date,
    createdAt: Date,
    updatedAt: Date,
  },
  { collection: "users" }
);

export const User = mongoose.model("User", userSchema);
