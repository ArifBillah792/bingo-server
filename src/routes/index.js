import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware/require-role.js";
import { verifyToken } from "../middleware/verify-token.js";
import { areaController } from "../modules/area/area.controller.js";
import { adminAreaRoutes } from "../modules/area/area.routes.js";
import { assistantRoutes } from "../modules/assistant/assistant.routes.js";
import { categoryController } from "../modules/category/category.controller.js";
import { adminCategoryRoutes } from "../modules/category/category.routes.js";
import { dashboardController } from "../modules/dashboard/dashboard.controller.js";
import { notificationRoutes } from "../modules/notification/notification.routes.js";
import { adminOperatorRoutes } from "../modules/operator/operator.routes.js";
import { operatorRecyclingRoutes } from "../modules/recycling/recycling.routes.js";
import { adminRecyclingCenterRoutes } from "../modules/recycling-center/recycling-center.routes.js";
import { customerPaymentRoutes, paymentCallbackRoutes } from "../modules/payment/payment.routes.js";
import {
  adminRequestRoutes,
  customerRequestRoutes,
  operatorRequestRoutes,
} from "../modules/request/request.routes.js";
import { uploadRoutes } from "../modules/upload/upload.routes.js";
import userRoutes from "../modules/user/user.routes.js";

const router = Router();

router.get("/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({
    data: { status: "ok", database: connected ? "connected" : "disconnected" },
  });
});

router.use(userRoutes);

// Public, no login. The lists have active items only.
router.get("/categories", categoryController.listActive);
router.get("/areas", areaController.listActive);
router.use("/assistant", assistantRoutes);

router.use("/uploads", verifyToken, uploadRoutes);
router.use("/notifications", verifyToken, notificationRoutes);
router.get("/dashboard", verifyToken, requireRole("customer"), dashboardController.customer);
router.use("/requests", verifyToken, requireRole("customer"), customerRequestRoutes);
// The callbacks come first, because the gateway has no token
router.use("/payments", paymentCallbackRoutes);
router.use("/payments", verifyToken, requireRole("customer"), customerPaymentRoutes);
router.get("/operator/dashboard", verifyToken, requireRole("operator"), dashboardController.operator);
router.use("/operator/requests", verifyToken, requireRole("operator"), operatorRequestRoutes);
router.use("/operator/recycling", verifyToken, requireRole("operator"), operatorRecyclingRoutes);

// Every URL that starts with /admin needs an admin token
router.use("/admin", verifyToken, requireRole("admin"));
router.get("/admin/dashboard", dashboardController.admin);
router.use("/admin/categories", adminCategoryRoutes);
router.use("/admin/areas", adminAreaRoutes);
router.use("/admin/recycling-centers", adminRecyclingCenterRoutes);
router.use("/admin/operators", adminOperatorRoutes);
router.use("/admin/requests", adminRequestRoutes);

export default router;
