// Every API error has the same shape: { error: { code, message } }
export function sendError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}
