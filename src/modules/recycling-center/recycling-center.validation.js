import { z } from "zod";

export const createRecyclingCenterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  contact: z.string().trim().min(5).max(100),
  isActive: z.boolean(),
});

export const updateRecyclingCenterSchema = createRecyclingCenterSchema.partial();
