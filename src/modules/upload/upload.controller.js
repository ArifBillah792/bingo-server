import { saveImage } from "./upload.service.js";

export async function uploadImage(req, res) {
  const url = await saveImage(req.body);
  res.status(201).json({ data: { url } });
}
