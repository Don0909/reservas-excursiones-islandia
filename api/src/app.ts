import express, { type NextFunction, type Request, type Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import { sendError, sendValidationError } from "./http/errors.js";
import { findActivityBySlug, listActivities } from "./repositories/activities.js";
import { createBooking, findBooking, getAvailability } from "./repositories/bookings.js";
import { activityQuerySchema } from "./validation/activityQuery.js";
import { availabilityQuerySchema, bookingSchema, lookupSchema } from "./validation/booking.js";

export interface AppOptions {
  now?: () => Date;
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

export function createApp(db: DatabaseSync, options: AppOptions = {}) {
  const now = options.now ?? (() => new Date());
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/activities", (req, res) => {
    const parsed = activityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, "invalid_query", parsed.error.issues);
      return;
    }
    res.json(listActivities(db, parsed.data));
  });

  app.get("/api/activities/:slug/availability", (req, res) => {
    const parsed = availabilityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, "invalid_query", parsed.error.issues);
      return;
    }
    const availability = getAvailability(db, String(req.params.slug), parsed.data.date);
    if (availability === undefined) {
      sendError(res, 404, "activity_not_found", "Activity not found.");
      return;
    }
    res.json(availability);
  });

  app.get("/api/activities/:slug", (req, res) => {
    const activity = findActivityBySlug(db, String(req.params.slug));
    if (activity === undefined) {
      sendError(res, 404, "activity_not_found", "Activity not found.");
      return;
    }
    res.json(activity);
  });

  app.post("/api/bookings", (req, res) => {
    const parsed = bookingSchema(now()).safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, "invalid_body", parsed.error.issues);
      return;
    }

    const result = createBooking(db, parsed.data);
    if (result.status === "activity_not_found") {
      sendError(res, 404, "activity_not_found", "Activity not found.");
      return;
    }
    if (result.status === "not_enough_capacity") {
      sendError(
        res,
        409,
        "not_enough_capacity",
        result.available === 0
          ? "This activity is sold out on the selected date."
          : `Only ${result.available} spots are left on the selected date.`,
      );
      return;
    }
    res.status(201).json(result.booking);
  });

  app.post("/api/bookings/lookup", (req, res) => {
    const parsed = lookupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, "invalid_body", parsed.error.issues);
      return;
    }
    const booking = findBooking(db, parsed.data.referenceCode, parsed.data.customerEmail);
    if (booking === undefined) {
      sendError(res, 404, "booking_not_found", "No booking matches those details.");
      return;
    }
    res.json(booking);
  });

  app.use("/api", (_req, res) => {
    sendError(res, 404, "route_not_found", "Route not found.");
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = statusOf(error);
    if (status === 413) {
      sendError(res, 413, "payload_too_large", "The request body is too large.");
      return;
    }
    if (status !== undefined && status >= 400 && status < 500) {
      const type = (error as { type?: unknown }).type;
      sendError(
        res,
        400,
        type === "entity.parse.failed" ? "invalid_json" : "invalid_request",
        "The request body could not be read as valid JSON.",
      );
      return;
    }
    console.error(error);
    sendError(res, 500, "internal_error", "Something went wrong on our side.");
  });

  return app;
}
