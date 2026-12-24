import mongoose from "mongoose";
import { ignoreCase } from "../../lib/crud-service.js";

const areaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    city: { type: String, required: true },
    description: { type: String, required: true },
    isActive: { type: Boolean, required: true },
  },
  { timestamps: true, versionKey: false }
);

// Two cities can have an area with the same name, but one city cannot
areaSchema.index({ name: 1, city: 1 }, { unique: true, collation: ignoreCase });

export const Area = mongoose.model("Area", areaSchema, "areas");
