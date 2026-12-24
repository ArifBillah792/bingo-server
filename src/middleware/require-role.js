import { sendError } from "../lib/http-error.js";

// Use after verifyToken. Example: requireRole("admin")
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, 403, "FORBIDDEN", "You do not have permission to do this");
    }
    next();
  };
}
