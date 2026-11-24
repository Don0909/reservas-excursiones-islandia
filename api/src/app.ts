import express, { type NextFunction, type Request, type Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import { sendError } from "./http/errors.js";
import { findActivityBySlug, listActivities } from "./repositories/activities.js";
import { activityQuerySchema } from "./validation/activityQuery.js";

export function createApp(db: DatabaseSync) {
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/activities", (req, res) => {
    const parsed = activityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "invalid_query",
        "Some query parameters are not valid.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      );
      return;
    }
    res.json(listActivities(db, parsed.data));
  });

  app.get("/api/activities/:slug", (req, res) => {
    const activity = findActivityBySlug(db, String(req.params.slug));
    if (activity === undefined) {
      sendError(res, 404, "activity_not_found", "Activity not found.");
      return;
    }
    res.json(activity);
  });

  app.use("/api", (_req, res) => {
    sendError(res, 404, "route_not_found", "Route not found.");
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    sendError(res, 500, "internal_error", "Something went wrong on our side.");
  });

  return app;
}
