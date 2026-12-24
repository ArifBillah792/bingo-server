import { z } from "zod";
import { imageUrlSchema } from "../../lib/image-url.js";
import { phoneSchema } from "../../lib/phone.js";

// No email and no role here. Zod removes them if someone sends them.
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone: phoneSchema,
    image: imageUrlSchema,
  })
  .partial();
