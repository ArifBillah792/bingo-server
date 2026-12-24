import { z } from "zod";
import { phoneSchema } from "../../lib/phone.js";

const operatorFields = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  phone: phoneSchema,
  isActive: z.boolean(),
});

export const createOperatorSchema = operatorFields.extend({
  password: z.string().min(8).max(128),
});

// No password and no role here. Zod removes them if someone sends them.
export const updateOperatorSchema = operatorFields.partial();
