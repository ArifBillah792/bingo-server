import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

// REVIEW: money was received, but it cannot count as a normal payment. An admin must check it.
export const TRANSACTION_STATUSES = ["PENDING", "PAID", "FAILED", "REVIEW"];

// One document for every time a customer clicks Pay Now
const transactionSchema = new mongoose.Schema(
  {
    tranId: { type: String, required: true, unique: true },
    requestId: { type: ObjectId, required: true },
    requestNumber: { type: String, required: true }, // copy, for the search box
    customerId: { type: ObjectId, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    status: { type: String, enum: TRANSACTION_STATUSES, default: "PENDING" },
    method: String, // from the gateway, like "BKASH-BKash"
    valId: String, // the gateway's id of a successful payment
    failureReason: String,
    isCancelled: Boolean, // true when it FAILED because the customer cancelled
    adminNote: String, // why an admin should look at it. Customers never get this field.
    paidAt: Date,
  },
  { timestamps: true, versionKey: false }
);

transactionSchema.index({ customerId: 1, createdAt: -1 });

// MongoDB itself refuses a second PAID transaction for the same request
transactionSchema.index(
  { requestId: 1 },
  { unique: true, partialFilterExpression: { status: "PAID" } }
);

export const Transaction = mongoose.model("Transaction", transactionSchema, "transactions");
