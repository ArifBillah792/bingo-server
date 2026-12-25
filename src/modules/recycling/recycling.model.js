import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

// PENDING is never saved: a category without a record is still PENDING.
// Saving the record is what makes the category PROCESSED.
export const PROCESSING_STATUSES = ["PENDING", "PROCESSED"];

// One record for each waste category of a request
const recyclingRecordSchema = new mongoose.Schema(
  {
    requestId: { type: ObjectId, required: true },
    categoryId: { type: ObjectId, required: true },
    categoryName: { type: String, required: true },
    operatorId: { type: ObjectId, required: true },
    actualWeight: { type: Number, required: true },
    recyclableWeight: { type: Number, required: true },
    nonRecyclableWeight: { type: Number, required: true },
    centerId: ObjectId,
    centerName: String, // copy, so a later change of the center never changes old records
    notes: String,
    status: { type: String, enum: PROCESSING_STATUSES, required: true },
  },
  { timestamps: true, versionKey: false }
);

// The database itself refuses a second record for the same category of a request
recyclingRecordSchema.index({ requestId: 1, categoryId: 1 }, { unique: true });

export const RecyclingRecord = mongoose.model(
  "RecyclingRecord",
  recyclingRecordSchema,
  "recyclingRecords"
);
