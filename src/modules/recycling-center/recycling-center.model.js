import mongoose from "mongoose";
import { ignoreCase } from "../../lib/crud-service.js";

const recyclingCenterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    address: { type: String, required: true },
    contact: { type: String, required: true },
    isActive: { type: Boolean, required: true },
  },
  { timestamps: true, versionKey: false }
);

recyclingCenterSchema.index({ name: 1 }, { unique: true, collation: ignoreCase });

export const RecyclingCenter = mongoose.model(
  "RecyclingCenter",
  recyclingCenterSchema,
  "recyclingCenters"
);
