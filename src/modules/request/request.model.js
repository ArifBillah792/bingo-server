import mongoose from "mongoose";
import { ROLES } from "../../lib/roles.js";
import { PAYMENT_STATUSES, REQUEST_STATUSES } from "./request.status.js";

const { ObjectId } = mongoose.Schema.Types;

// categoryName and unitPrice are copies made at request time,
// so a later price change never changes an old request
const itemSchema = new mongoose.Schema(
  {
    categoryId: { type: ObjectId, required: true },
    categoryName: { type: String, required: true },
    unitPrice: { type: Number, required: true },
    estimatedWeight: { type: Number, required: true },
    description: String,
    image: String,
    actualWeight: Number, // the operator weighs the waste at collection
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: REQUEST_STATUSES, required: true },
    by: { type: String, enum: [...ROLES, "system"], required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customerId: { type: ObjectId, required: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
    },
    items: { type: [itemSchema], required: true },
    pickup: {
      address: { type: String, required: true },
      areaId: { type: ObjectId, required: true },
      areaName: { type: String, required: true }, // copy, like "Banani, Dhaka"
      // Text like "2026-12-25". A calendar day has no time zone, a Date does.
      preferredDate: { type: String, required: true },
      preferredSlot: { type: String, required: true },
      instructions: String,
    },
    operatorId: ObjectId,
    // Every operator this request ever had, so none of them can be deleted
    assignedOperatorIds: [ObjectId],
    schedule: { date: String, slot: String },
    collection: { date: Date, proofImage: String, notes: String },
    estimatedFee: { type: Number, required: true },
    finalFee: Number,
    status: { type: String, enum: REQUEST_STATUSES, default: "REQUESTED" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "UNPAID" },
    rejectionReason: String,
    statusHistory: [historySchema],
  },
  {
    timestamps: true,
    versionKey: false,
    // "collection" is normally a reserved word in Mongoose. We only use it as data.
    suppressReservedKeysWarning: true,
    toJSON: { virtuals: true },
    id: false,
  }
);

// Makes .populate("operator") work: it reads the user whose _id is operatorId.
// Nothing extra is saved in the database.
requestSchema.virtual("operator", {
  ref: "User",
  localField: "operatorId",
  foreignField: "_id",
  justOne: true,
});

// The same for .populate("recyclingRecords"): all records whose requestId is this request
requestSchema.virtual("recyclingRecords", {
  ref: "RecyclingRecord",
  localField: "_id",
  foreignField: "requestId",
});

requestSchema.index({ customerId: 1, createdAt: -1 });
requestSchema.index({ operatorId: 1, createdAt: -1 });

export const Request = mongoose.model("Request", requestSchema, "requests");
