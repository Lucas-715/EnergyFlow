import express from "express";
import { once } from "node:events";
const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    ["http://127.0.0.1:3100", "http://127.0.0.1:3420"].includes(origin)
  )
    res.setHeader("Access-Control-Allow-Origin", origin);
  next();
});
app.use(express.static("apps/alerts-remote/dist"));
const server = app.listen(4174, "127.0.0.1");
await once(server, "listening");
if (process.argv.includes("--check")) {
  try {
    await import("./remote-check.mjs");
  } finally {
    server.close();
  }
} else console.log("Abra http://127.0.0.1:3100/alerts?mf=1");
