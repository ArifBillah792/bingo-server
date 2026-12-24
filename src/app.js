import express from "express";
import router from "./routes/index.js";

const app = express();

app.use(express.json());
app.use("/api/v1", router);

app.get("/", (req, res) => {
  res.send("BinGo server is running");
});

export default app;
