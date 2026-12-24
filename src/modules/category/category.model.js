import mongoose from "mongoose";
import { ignoreCase } from "../../lib/crud-service.js";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    acceptedExamples: { type: [String], required: true },
    pricePerKg: { type: Number, required: true },
    isActive: { type: Boolean, required: true },
  },
  { timestamps: true, versionKey: false }
);

// "Plastic" and "plastic" cannot both exist
categorySchema.index({ name: 1 }, { unique: true, collation: ignoreCase });

export const Category = mongoose.model("Category", categorySchema, "categories");
