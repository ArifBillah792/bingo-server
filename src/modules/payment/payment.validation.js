import { z } from "zod";
import { TRANSACTION_STATUSES } from "./payment.model.js";

const tranId = z.string().regex(/^[A-Z0-9-]{1,30}$/, "Invalid transaction id");

// Only the request id. The amount comes from MongoDB, never from the browser.
export const startPaymentSchema = z.object({
  requestId: z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id"),
});

export const tranIdSchema = z.object({ tranId });

export const paymentQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(["all", ...TRANSACTION_STATUSES]).default("all"),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

// What we use from the form that SSLCommerz sends. Zod removes all other fields.
// Nothing here is trusted: val_id is only used to ask the validation API.
export const callbackSchema = z.object({
  tran_id: tranId,
  status: z.string().max(30).default(""),
  val_id: z.string().max(100).default(""),
  error: z.string().transform((text) => text.trim().slice(0, 200)).default(""),
});
