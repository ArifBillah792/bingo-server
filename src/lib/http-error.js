// Every API error has the same shape: { error: { code, message } }
export function sendError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}

// Services have no "res", so they throw this and the error handler sends it.
// Example: throw new HttpError(404, "NOT_FOUND", "Category not found");
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
