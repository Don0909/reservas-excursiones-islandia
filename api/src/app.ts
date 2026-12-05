import express, { type NextFunction, type Request, type Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import { sendError, sendValidationError } from "./http/errors.js";
import { findActivityBySlug, listActivities } from "./repositories/activities.js";
import { createBooking, findBooking, getAvailability } from "./repositories/bookings.js";
import { getDeparture, listDepartures, setCheckIn } from "./repositories/guide.js";
import { getOperatorOverview } from "./repositories/operator.js";
import { activityQuerySchema } from "./validation/activityQuery.js";
import {
  availabilityQuerySchema,
  bookingSchema,
  idempotencyKeySchema,
  lookupSchema,
} from "./validation/booking.js";
import { checkInSchema, guideQuerySchema, referenceCodeSchema } from "./validation/guide.js";
import { operatorQuerySchema } from "./validation/operatorQuery.js";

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
    let idempotencyKey: string | undefined;
    const keyHeader = req.get("Idempotency-Key");
    if (keyHeader !== undefined) {
      const parsedKey = idempotencyKeySchema.safeParse(keyHeader);
      if (!parsedKey.success) {
        sendError(res, 400, "invalid_idempotency_key", "The Idempotency-Key header is not valid.", [
          {
            field: "Idempotency-Key",
            message: parsedKey.error.issues[0]?.message ?? "is not valid",
          },
        ]);
        return;
      }
      idempotencyKey = parsedKey.data;
    }

    const parsed = bookingSchema(now()).safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, "invalid_body", parsed.error.issues);
      return;
    }

    const result = createBooking(db, { ...parsed.data, idempotencyKey });
    switch (result.status) {
      case "activity_not_found":
        sendError(res, 404, "activity_not_found", "Activity not found.");
        return;
      case "idempotency_key_reused":
        sendError(
          res,
          422,
          "idempotency_key_reused",
          "This Idempotency-Key was already used with different booking data.",
        );
        return;
      case "not_enough_capacity":
        sendError(
          res,
          409,
          "not_enough_capacity",
          result.available === 0
            ? "This activity is sold out on the selected date."
            : `Only ${result.available} spots are left on the selected date.`,
        );
        return;
      case "already_created":
        res.set("Idempotent-Replayed", "true").status(200).json(result.booking);
        return;
      case "created":
        res.status(201).json(result.booking);
        return;
    }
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

  // Panel del operador: solo datos agregados (sin nombres ni emails). En un sistema real
  // iría detrás de autenticación; en este proyecto de portfolio es público a propósito.
  app.get("/api/operator/overview", (req, res) => {
    const parsed = operatorQuerySchema(now()).safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, "invalid_query", parsed.error.issues);
      return;
    }
    res.json(getOperatorOverview(db, parsed.data.from, parsed.data.days));
  });

  // App del guía: salidas del día y check-in. La lista de una salida lleva nombres (no emails)
  // para reconocer a cada persona; igual que el panel, en un sistema real iría con login.
  app.get("/api/guide/departures", (req, res) => {
    const parsed = guideQuerySchema(now()).safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, "invalid_query", parsed.error.issues);
      return;
    }
    res.json(listDepartures(db, parsed.data.date));
  });

  app.get("/api/guide/departures/:slug", (req, res) => {
    const parsed = guideQuerySchema(now()).safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, "invalid_query", parsed.error.issues);
      return;
    }
    const detail = getDeparture(db, String(req.params.slug), parsed.data.date);
    if (detail === undefined) {
      sendError(res, 404, "departure_not_found", "No bookings for this tour on that date.");
      return;
    }
    res.json(detail);
  });

  app.put("/api/bookings/:code/check-in", (req, res) => {
    const code = referenceCodeSchema.safeParse(req.params.code);
    const parsed = checkInSchema(now()).safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, "invalid_body", parsed.error.issues);
      return;
    }
    if (!code.success) {
      sendError(res, 404, "booking_not_found", "Booking not found.");
      return;
    }
    const result = setCheckIn(db, code.data, parsed.data);
    switch (result.status) {
      case "booking_not_found":
        sendError(res, 404, "booking_not_found", "Booking not found.");
        return;
      case "booking_cancelled":
        sendError(res, 409, "booking_cancelled", "This booking was cancelled.");
        return;
      case "ok":
        res.json({ referenceCode: result.referenceCode, checkedInAt: result.checkedInAt });
        return;
    }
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
