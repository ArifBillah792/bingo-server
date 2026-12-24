import { createCrudService } from "../../lib/crud-service.js";
import { isReferenced } from "../../lib/usage.js";
import { Area } from "./area.model.js";

export const areaService = createCrudService({
  Model: Area,
  label: "Service area",
  searchFields: ["name", "city"],
  isUsed: (id) => isReferenced("requests", "pickup.areaId", id),
});
