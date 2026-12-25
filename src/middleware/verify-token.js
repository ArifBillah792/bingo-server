import { auth } from "../lib/auth.js";
import { sendError } from "../lib/http-error.js";
import { User } from "../modules/user/user.model.js";

// Checks "Authorization: Bearer <token>" and puts the user on req.user
export async function verifyToken(req, res, next) {
  const [type, token] = (req.headers.authorization ?? "").split(" ");
  if (type !== "Bearer" || !token) {
    return sendError(res, 401, "UNAUTHENTICATED", "Please log in first");
  }

  // Checks signature, issuer, audience and expiry. payload is null if any fail.
  const { payload } = await auth.api.verifyJWT({ body: { token } });
  if (!payload) {
    return sendError(res, 401, "INVALID_TOKEN", "Invalid or expired token");
  }

  // Read the user from MongoDB, so role and status are always up to date
  const user = await User.findById(payload.id);
  if (!user) {
    return sendError(res, 401, "INVALID_TOKEN", "User no longer exists");
  }
  // A new password also ends the tokens made before it. iat is the time in seconds
  // when the token was made.
  if (user.tokensValidAfter && payload.iat * 1000 <= user.tokensValidAfter.getTime()) {
    return sendError(res, 401, "INVALID_TOKEN", "Please log in again");
  }
  if (!user.isActive) {
    return sendError(res, 403, "ACCOUNT_DEACTIVATED", "Your account has been deactivated");
  }

  req.user = user;
  next();
}
