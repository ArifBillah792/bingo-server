import { Router } from "express";
import { listQuerySchema } from "../../lib/crud-service.js";
import { validate, validateId } from "../../middleware/validate.js";
import { areaController } from "./area.controller.js";
import { createAreaSchema, updateAreaSchema } from "./area.validation.js";

// routes/index.js mounts this under /admin, where only admins can enter
export const adminAreaRoutes = Router();

adminAreaRoutes.get("/", validate(listQuerySchema, "query"), areaController.list);
adminAreaRoutes.post("/", validate(createAreaSchema), areaController.create);
adminAreaRoutes.patch("/:id", validateId, validate(updateAreaSchema), areaController.update);
adminAreaRoutes.delete("/:id", validateId, areaController.remove);
