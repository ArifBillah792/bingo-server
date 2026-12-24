import { z } from "zod";

export const createAreaSchema = z.object({
  name: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(300),
  isActive: z.boolean(),
});

export const updateAreaSchema = createAreaSchema.partial();
