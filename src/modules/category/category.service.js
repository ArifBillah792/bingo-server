import { createCrudService } from "../../lib/crud-service.js";
import { isReferenced } from "../../lib/usage.js";
import { Category } from "./category.model.js";

export const categoryService = createCrudService({
  Model: Category,
  label: "Category",
  searchFields: ["name", "description", "acceptedExamples"],
  isUsed: async (id) =>
    (await isReferenced("requests", "items.categoryId", id)) ||
    (await isReferenced("recyclingRecords", "categoryId", id)),
});
