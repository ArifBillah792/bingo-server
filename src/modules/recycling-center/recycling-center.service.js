import { createCrudService } from "../../lib/crud-service.js";
import { isReferenced } from "../../lib/usage.js";
import { RecyclingCenter } from "./recycling-center.model.js";

export const recyclingCenterService = createCrudService({
  Model: RecyclingCenter,
  label: "Recycling center",
  searchFields: ["name", "address", "contact"],
  isUsed: (id) => isReferenced("recyclingRecords", "centerId", id),
});
