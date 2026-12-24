import { Router } from "express";
import { validate, validateId } from "../../middleware/validate.js";
import { notificationController } from "./notification.controller.js";
import { notificationQuerySchema } from "./notification.validation.js";

// routes/index.js mounts this under /notifications, for every logged-in user
export const notificationRoutes = Router();

notificationRoutes.get("/", validate(notificationQuerySchema, "query"), notificationController.list);
notificationRoutes.patch("/read-all", notificationController.markAllRead);
notificationRoutes.patch("/:id/read", validateId, notificationController.markRead);
