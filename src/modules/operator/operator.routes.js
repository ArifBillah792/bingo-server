import { Router } from "express";
import { listQuerySchema } from "../../lib/crud-service.js";
import { validate, validateId } from "../../middleware/validate.js";
import { dashboardController } from "../dashboard/dashboard.controller.js";
import { operatorController } from "./operator.controller.js";
import { createOperatorSchema, setPasswordSchema, updateOperatorSchema } from "./operator.validation.js";

// routes/index.js mounts this under /admin, where only admins can enter
export const adminOperatorRoutes = Router();

adminOperatorRoutes.get("/", validate(listQuerySchema, "query"), operatorController.list);
adminOperatorRoutes.post("/", validate(createOperatorSchema), operatorController.create);
adminOperatorRoutes.patch("/:id", validateId, validate(updateOperatorSchema), operatorController.update);
adminOperatorRoutes.patch("/:id/password", validateId, validate(setPasswordSchema), operatorController.setPassword);
adminOperatorRoutes.get("/:id/statistics", validateId, dashboardController.operatorStatistics);
adminOperatorRoutes.delete("/:id", validateId, operatorController.remove);
