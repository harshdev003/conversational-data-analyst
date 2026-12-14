import cors from "cors";
import express, { type Express } from "express";
import type { DatabaseSync } from "node:sqlite";
import type { Planner } from "./ai/planner.js";
import { AskService } from "./query/askService.js";
import { apiRouter, errorHandler } from "./routes/api.js";

export function createApp(db: DatabaseSync, planner: Planner, clientOrigin: string): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "10kb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
  app.use("/api", apiRouter(new AskService(db, planner)));
  app.use((_req, res) => res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Route not found" } }));
  app.use(errorHandler);
  return app;
}
