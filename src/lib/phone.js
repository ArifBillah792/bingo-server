import { z } from "zod";

// Used for customer sign-up and for operators
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?88)?01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number");
