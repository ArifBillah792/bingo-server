import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({
    data: { status: "ok", database: connected ? "connected" : "disconnected" },
  });
});

export default router;
