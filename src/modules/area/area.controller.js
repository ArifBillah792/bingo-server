import { createCrudController } from "../../lib/crud-controller.js";
import { areaService } from "./area.service.js";

export const areaController = createCrudController(areaService);
