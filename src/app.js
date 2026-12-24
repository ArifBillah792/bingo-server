import express from "express";
import { toNodeHandler } from "better-auth/node";
import { connectDB } from "./config/db.js";
import { auth } from "./lib/auth.js";
import { errorHandler } from "./middleware/error-handler.js";
import router from "./routes/index.js";

await connectDB();

const app = express();

// Better Auth reads the raw request body, so it must come before express.json()
app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req, res) => {
  res.send("BinGo server is running");
});

app.use(errorHandler);

export default app;
