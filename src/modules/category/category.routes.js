import { Router } from "express";
import { listQuerySchema } from "../../lib/crud-service.js";
import { validate, validateId } from "../../middleware/validate.js";
import { categoryController } from "./category.controller.js";
import { createCategorySchema, updateCategorySchema } from "./category.validation.js";

// routes/index.js mounts this under /admin, where only admins can enter
export const adminCategoryRoutes = Router();

adminCategoryRoutes.get("/", validate(listQuerySchema, "query"), categoryController.list);
adminCategoryRoutes.post("/", validate(createCategorySchema), categoryController.create);
adminCategoryRoutes.patch("/:id", validateId, validate(updateCategorySchema), categoryController.update);
adminCategoryRoutes.delete("/:id", validateId, categoryController.remove);
