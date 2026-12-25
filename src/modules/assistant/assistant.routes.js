import { Router } from "express";
import { rateLimit } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import { assistantController } from "./assistant.controller.js";
import { chatSchema } from "./assistant.validation.js";

// routes/index.js mounts this under /assistant. No login, because visitors can ask too.
export const assistantRoutes = Router();

assistantRoutes.post(
  "/chat",
  validate(chatSchema),
  rateLimit("assistant", 10),
  assistantController.chat
);
