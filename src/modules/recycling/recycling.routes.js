import { Router } from "express";
import { validate, validateId } from "../../middleware/validate.js";
import { recyclingCenterController } from "../recycling-center/recycling-center.controller.js";
import { recyclingController } from "./recycling.controller.js";
import { recordRecyclingSchema, recyclingQuerySchema } from "./recycling.validation.js";

// routes/index.js mounts this under /operator/recycling, where only operators can enter.
// :id is the id of the collection request.
export const operatorRecyclingRoutes = Router();

operatorRecyclingRoutes.get("/", validate(recyclingQuerySchema, "query"), recyclingController.list);
operatorRecyclingRoutes.get("/centers", recyclingCenterController.listActive);
operatorRecyclingRoutes.post("/:id/records", validateId, validate(recordRecyclingSchema), recyclingController.record);
operatorRecyclingRoutes.patch("/:id/complete", validateId, recyclingController.complete);
