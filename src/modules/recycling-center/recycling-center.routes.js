import { Router } from "express";
import { listQuerySchema } from "../../lib/crud-service.js";
import { validate, validateId } from "../../middleware/validate.js";
import { recyclingCenterController } from "./recycling-center.controller.js";
import { createRecyclingCenterSchema, updateRecyclingCenterSchema } from "./recycling-center.validation.js";

// routes/index.js mounts this under /admin, where only admins can enter
export const adminRecyclingCenterRoutes = Router();

adminRecyclingCenterRoutes.get("/", validate(listQuerySchema, "query"), recyclingCenterController.list);
adminRecyclingCenterRoutes.post("/", validate(createRecyclingCenterSchema), recyclingCenterController.create);
adminRecyclingCenterRoutes.patch("/:id", validateId, validate(updateRecyclingCenterSchema), recyclingCenterController.update);
adminRecyclingCenterRoutes.delete("/:id", validateId, recyclingCenterController.remove);
