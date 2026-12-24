import { createCrudController } from "../../lib/crud-controller.js";
import { operatorService } from "./operator.service.js";

export const operatorController = createCrudController(operatorService);
