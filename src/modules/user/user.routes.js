import { Router } from "express";
import { requireRole } from "../../middleware/require-role.js";
import { validate } from "../../middleware/validate.js";
import { verifyToken } from "../../middleware/verify-token.js";
import { getMe, updateMe } from "./user.controller.js";
import { updateProfileSchema } from "./user.validation.js";

const router = Router();

router.get("/me", verifyToken, getMe);
router.patch(
  "/me",
  verifyToken,
  requireRole("customer", "operator"),
  validate(updateProfileSchema),
  updateMe
);

export default router;
