import express from "express";
import { toNodeHandler } from "better-auth/node";
import { connectDB } from "./config/db.js";
import { auth } from "./lib/auth.js";
import { sendError } from "./lib/http-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import router from "./routes/index.js";

await connectDB();

const app = express();

// On Vercel a proxy stands in front of this server. This makes req.ip the address
// that the proxy saw, and not the address of the proxy itself.
app.set("trust proxy", 1);

// Better Auth reads the raw request body, so it must come before express.json()
app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req, res) => {
  res.send("BinGo server is running");
});

// No route above matched. Without this, Express would answer with an HTML page.
app.use((req, res) => {
  sendError(res, 404, "NOT_FOUND", "This address does not exist");
});

app.use(errorHandler);

export default app;
