import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(500),
  // Only images that came from our own upload route
  image: z.url({
    protocol: /^https$/,
    hostname: /^i\.ibb\.co$/,
    error: "Upload an image first",
  }),
  acceptedExamples: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
  pricePerKg: z
    .number()
    .positive("Price must be above 0")
    .max(100000)
    .multipleOf(0.01, "Use at most 2 decimals"),
  isActive: z.boolean(),
});

// Editing can send only the fields that change
export const updateCategorySchema = createCategorySchema.partial();
