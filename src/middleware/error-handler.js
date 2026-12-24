import { HttpError, sendError } from "../lib/http-error.js";

// Express sends every thrown error here. It must be the last app.use().
// The four parameters tell Express that this is an error handler.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof HttpError) {
    return sendError(res, error.status, error.code, error.message);
  }
  // MongoDB code for breaking a unique index
  if (error.code === 11000) {
    return sendError(res, 409, "ALREADY_EXISTS", "An item with this name already exists");
  }
  // These two come from Express when it reads the request body
  if (error.type === "entity.too.large") {
    return sendError(res, 413, "TOO_LARGE", "The file or data you sent is too large");
  }
  if (error.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_JSON", "The request body is not valid JSON");
  }

  console.error(error);
  sendError(res, 500, "SERVER_ERROR", "Something went wrong. Please try again.");
}
