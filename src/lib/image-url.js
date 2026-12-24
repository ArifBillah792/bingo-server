import { z } from "zod";

// Only images that came from our own upload route
export const imageUrlSchema = z.url({
  protocol: /^https$/,
  hostname: /^i\.ibb\.co$/,
  error: "Upload an image first",
});
