import { Router } from "express";
import mongoose from "mongoose";
import userRoutes from "../modules/user/user.routes.js";

const router = Router();

router.get("/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({
    data: { status: "ok", database: connected ? "connected" : "disconnected" },
  });
});

router.use(userRoutes);

export default router;
