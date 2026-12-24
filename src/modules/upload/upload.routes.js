import express, { Router } from "express";
import { uploadImage } from "./upload.controller.js";

// routes/index.js mounts this under /admin, where only admins can enter
export const adminUploadRoutes = Router();

// The browser sends the image file itself as the body, not JSON.
// express.raw puts its bytes in req.body and stops above 5 MB.
const readImage = express.raw({
  type: ["image/jpeg", "image/png", "image/webp"],
  limit: "5mb",
});

adminUploadRoutes.post("/", readImage, uploadImage);
