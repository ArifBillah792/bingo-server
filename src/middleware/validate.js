import { z } from "zod";
import { sendError } from "../lib/http-error.js";

// Checks one part of the request with a Zod schema. The clean values are saved
// in req.valid, because Express 5 does not allow changing req.query.
// Example: validate(createCategorySchema) or validate(listQuerySchema, "query")
export function validate(schema, part = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join(".");
      const message = field ? `${field}: ${issue.message}` : issue.message;
      return sendError(res, 400, "VALIDATION_ERROR", message);
    }
    req.valid = { ...req.valid, [part]: result.data };
    next();
  };
}

// For routes with an :id in the URL
export const validateId = validate(
  z.object({ id: z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id") }),
  "params"
);
