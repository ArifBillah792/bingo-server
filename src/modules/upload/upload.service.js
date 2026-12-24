import { HttpError } from "../../lib/http-error.js";

// A file name or Content-Type can lie, so look at the first bytes of the file
function getImageType(bytes) {
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  const isWebp =
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP";
  return isWebp ? "webp" : null;
}

// Sends the image to ImgBB and returns its public URL
export async function saveImage(bytes) {
  // Not a Buffer means express.raw did not accept the Content-Type
  const type = Buffer.isBuffer(bytes) ? getImageType(bytes) : null;
  if (!type) {
    throw new HttpError(400, "INVALID_IMAGE", "Please upload a JPG, PNG or WebP image");
  }

  const form = new FormData();
  form.append("key", process.env.IMGBB_API_KEY);
  form.append("image", new Blob([bytes]), `image.${type}`);

  try {
    const response = await fetch("https://api.imgbb.com/1/upload", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(30000), // give up after 30 seconds
    });
    const result = await response.json();
    if (!result.success) throw new Error(`ImgBB answered with status ${response.status}`);
    return result.data.url;
  } catch (error) {
    console.error("Image upload failed:", error.message);
    throw new HttpError(502, "UPLOAD_FAILED", "Could not upload the image. Please try again.");
  }
}
