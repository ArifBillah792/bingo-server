import mongoose from "mongoose";
import { sendError } from "../lib/http-error.js";

// One document counts the requests of one visitor in one minute. The counts are in
// MongoDB, because Vercel can run several copies of this server with separate memory.
const rateLimitSchema = new mongoose.Schema(
  { _id: String, count: Number, expiresAt: Date },
  { versionKey: false }
);
// MongoDB deletes a document by itself after its expiresAt time
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit = mongoose.model("RateLimit", rateLimitSchema, "rateLimits");

const MINUTE = 60 * 1000;

// Example: rateLimit("assistant", 10) allows 10 requests per minute for each IP address
export function rateLimit(name, maxPerMinute) {
  return async (req, res, next) => {
    const now = Date.now();
    const minute = Math.floor(now / MINUTE);

    // $inc adds 1 in one step, so requests at the same moment are all counted.
    // upsert creates the document for the first request of the minute.
    const { count } = await RateLimit.findOneAndUpdate(
      { _id: `${name}:${req.ip}:${minute}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((minute + 1) * MINUTE) } },
      { upsert: true, returnDocument: "after" }
    );

    if (count > maxPerMinute) {
      const seconds = Math.ceil(((minute + 1) * MINUTE - now) / 1000);
      res.set("Retry-After", String(seconds));
      return sendError(
        res,
        429,
        "TOO_MANY_REQUESTS",
        `You are sending messages too fast. Please try again in ${seconds} seconds.`
      );
    }
    next();
  };
}
