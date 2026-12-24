import { createCrudController } from "../../lib/crud-controller.js";
import { recyclingCenterService } from "./recycling-center.service.js";

export const recyclingCenterController = createCrudController(recyclingCenterService);
