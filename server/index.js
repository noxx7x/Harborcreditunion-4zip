import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import express from "express";
import apiRouter from "./routes.js";
import { seedDatabaseIfEmpty } from "./db.js";
import { assertAuthConfig } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const isProduction = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 5000);

async function startServer() {
  assertAuthConfig();
  await seedDatabaseIfEmpty();

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "5mb" }));

  app.use("/api", apiRouter);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: rootDir,
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      // Express serves the SPA shell after Vite middleware so that the HTML
      // transformation always injects the React Fast Refresh preamble.
      appType: "custom",
    });

    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== "GET") return next();
      try {
        const indexPath = path.resolve(rootDir, "index.html");
        let html = fs.readFileSync(indexPath, "utf-8");
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader("Content-Type", "text/html").end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(rootDir, "dist");
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET") return next();
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `Port ${port} is already in use. Stop the other process or set PORT to a free port, for example: PORT=5001 npm run dev.`
      );
    } else {
      console.error("CashPlus server failed to listen:", error);
    }
    process.exit(1);
  });

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(
      `CashPlus server listening on http://0.0.0.0:${port} (${isProduction ? "production" : "development"})`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
