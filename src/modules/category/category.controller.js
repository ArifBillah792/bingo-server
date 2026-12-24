import { createCrudController } from "../../lib/crud-controller.js";
import { categoryService } from "./category.service.js";

export const categoryController = createCrudController(categoryService);
