import { Router } from "express";
import { validate, validateId } from "../../middleware/validate.js";
import { adminRequestController, customerRequestController } from "./request.controller.js";
import {
  adminRequestQuerySchema,
  assignOperatorSchema,
  createRequestSchema,
  rejectRequestSchema,
  requestQuerySchema,
} from "./request.validation.js";

// routes/index.js mounts this under /requests, where only customers can enter
export const customerRequestRoutes = Router();

customerRequestRoutes.get("/", validate(requestQuerySchema, "query"), customerRequestController.list);
customerRequestRoutes.post("/", validate(createRequestSchema), customerRequestController.create);
customerRequestRoutes.get("/:id", validateId, customerRequestController.getOne);
customerRequestRoutes.patch("/:id/cancel", validateId, customerRequestController.cancel);

// routes/index.js mounts this under /admin, where only admins can enter
export const adminRequestRoutes = Router();

adminRequestRoutes.get("/", validate(adminRequestQuerySchema, "query"), adminRequestController.list);
adminRequestRoutes.get("/:id", validateId, adminRequestController.getOne);
adminRequestRoutes.patch("/:id/approve", validateId, validate(assignOperatorSchema), adminRequestController.approve);
adminRequestRoutes.patch("/:id/reassign", validateId, validate(assignOperatorSchema), adminRequestController.reassign);
adminRequestRoutes.patch("/:id/reject", validateId, validate(rejectRequestSchema), adminRequestController.reject);
adminRequestRoutes.patch("/:id/cancel", validateId, adminRequestController.cancel);
