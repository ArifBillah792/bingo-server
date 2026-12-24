import { Router } from "express";
import { validate, validateId } from "../../middleware/validate.js";
import { paymentController } from "../payment/payment.controller.js";
import {
  adminRequestController,
  customerRequestController,
  operatorRequestController,
} from "./request.controller.js";
import {
  adminRequestQuerySchema,
  assignOperatorSchema,
  collectRequestSchema,
  createRequestSchema,
  rejectRequestSchema,
  requestQuerySchema,
  scheduleRequestSchema,
} from "./request.validation.js";

// routes/index.js mounts this under /requests, where only customers can enter
export const customerRequestRoutes = Router();

customerRequestRoutes.get("/", validate(requestQuerySchema, "query"), customerRequestController.list);
customerRequestRoutes.post("/", validate(createRequestSchema), customerRequestController.create);
customerRequestRoutes.get("/:id", validateId, customerRequestController.getOne);
customerRequestRoutes.patch("/:id/cancel", validateId, customerRequestController.cancel);

// routes/index.js mounts this under /operator/requests, where only operators can enter
export const operatorRequestRoutes = Router();

operatorRequestRoutes.get("/", validate(requestQuerySchema, "query"), operatorRequestController.list);
operatorRequestRoutes.get("/:id", validateId, operatorRequestController.getOne);
operatorRequestRoutes.patch("/:id/schedule", validateId, validate(scheduleRequestSchema), operatorRequestController.schedule);
operatorRequestRoutes.patch("/:id/collect", validateId, validate(collectRequestSchema), operatorRequestController.collect);
operatorRequestRoutes.patch("/:id/confirm-fee", validateId, operatorRequestController.confirmFee);

// routes/index.js mounts this under /admin, where only admins can enter
export const adminRequestRoutes = Router();

adminRequestRoutes.get("/", validate(adminRequestQuerySchema, "query"), adminRequestController.list);
adminRequestRoutes.get("/:id", validateId, adminRequestController.getOne);
adminRequestRoutes.get("/:id/payments", validateId, paymentController.listByRequest);
adminRequestRoutes.patch("/:id/approve", validateId, validate(assignOperatorSchema), adminRequestController.approve);
adminRequestRoutes.patch("/:id/reassign", validateId, validate(assignOperatorSchema), adminRequestController.reassign);
adminRequestRoutes.patch("/:id/reject", validateId, validate(rejectRequestSchema), adminRequestController.reject);
adminRequestRoutes.patch("/:id/cancel", validateId, adminRequestController.cancel);
