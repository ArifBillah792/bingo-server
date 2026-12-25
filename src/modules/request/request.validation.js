import { z } from "zod";
import { imageUrlSchema } from "../../lib/image-url.js";
import { isSlotOver, PICKUP_SLOTS } from "../../lib/pickup-slots.js";
import { PAYMENT_STATUSES, REQUEST_STATUSES } from "./request.status.js";

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id").toLowerCase();

export const weight = z
  .number()
  .max(10000, "Weight can be at most 10000 kg")
  .multipleOf(0.01, "Use at most 2 decimals");

const eachCategoryOnce = (items) =>
  new Set(items.map((item) => item.categoryId)).size === items.length;

// No price, fee, status or customer here. Zod removes them if someone sends them.
export const createRequestSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: objectId,
        estimatedWeight: weight.positive("Weight must be above 0"),
        description: z.string().trim().max(300).optional(),
        image: imageUrlSchema.optional(),
      })
    )
    .min(1, "Choose at least one category")
    .max(50)
    .refine(eachCategoryOnce, "Choose each category only once"),
  pickup: z
    .object({
      address: z.string().trim().min(10).max(200),
      areaId: objectId,
      preferredDate: z.iso.date("Choose a pickup date"),
      preferredSlot: z.enum(PICKUP_SLOTS),
      instructions: z.string().trim().max(500).optional(),
    })
    .refine((pickup) => !isSlotOver(pickup.preferredDate, pickup.preferredSlot), {
      path: ["preferredDate"],
      message: "This pickup time has already passed. Choose a later one.",
    }),
});

export const scheduleRequestSchema = z
  .object({ date: z.iso.date("Choose a pickup date"), slot: z.enum(PICKUP_SLOTS) })
  .refine((schedule) => !isSlotOver(schedule.date, schedule.slot), {
    path: ["date"],
    message: "This pickup time has already passed. Choose a later one.",
  });

// Only weights, a photo and notes. Zod removes any price or fee that is sent.
export const collectRequestSchema = z.object({
  weights: z
    .array(
      z.object({
        categoryId: objectId,
        // 0 is allowed: the customer may not have had this waste after all
        actualWeight: weight.nonnegative("Weight cannot be negative"),
      })
    )
    .max(50)
    .refine(eachCategoryOnce, "Send each category only once")
    .refine(
      (weights) => weights.some((item) => item.actualWeight > 0),
      "The total weight must be above 0"
    ),
  proofImage: imageUrlSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

// Query string of the request lists
export const requestQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(["all", ...REQUEST_STATUSES]).default("all"),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const adminRequestQuerySchema = requestQuerySchema.extend({
  // REVIEW is not a payment status of a request. It finds requests with a payment under review.
  paymentStatus: z.enum(["all", ...PAYMENT_STATUSES, "REVIEW"]).default("all"),
  operatorId: objectId.optional(),
});

export const assignOperatorSchema = z.object({ operatorId: objectId });

export const rejectRequestSchema = z.object({
  reason: z.string().trim().min(5, "Write at least 5 characters").max(500),
});
