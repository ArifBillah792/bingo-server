import { z } from "zod";
import { objectId, requestQuerySchema, weight } from "../request/request.validation.js";

// The actual weight is not here. The service reads it from the request.
export const recordRecyclingSchema = z.object({
  categoryId: objectId,
  recyclableWeight: weight.nonnegative("Weight cannot be negative"),
  nonRecyclableWeight: weight.nonnegative("Weight cannot be negative"),
  centerId: objectId.optional(),
  notes: z.string().trim().max(500).optional(),
});

// PAID means still to process, COMPLETED means finished
export const recyclingQuerySchema = requestQuerySchema.extend({
  status: z.enum(["all", "PAID", "COMPLETED"]).default("all"),
});
