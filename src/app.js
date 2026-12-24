import express from "express";
import { connectDB } from "./config/db.js";
import router from "./routes/index.js";

await connectDB();

const app = express();

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req, res) => {
  res.send("BinGo server is running");
});

export default app;
