import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { seedActivities } from "./db/seed.js";

const NOW = new Date("2026-11-24T12:00:00Z");

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  seedActivities(db);
  app = createApp(db, { now: () => NOW });
});

const validBooking = {
  activitySlug: "glacier-hike",
  date: "2026-12-10",
  guests: 2,
  customerName: "Ana García",
  customerEmail: "Ana@Example.com",
};

const book = (body: object) => request(app).post("/api/bookings").send(body);
const lookup = (body: object) => request(app).post("/api/bookings/lookup").send(body);

describe("POST /api/bookings", () => {
  it("creates a booking with a hard-to-guess code and never returns the email", async () => {
    const res = await book(validBooking);
    expect(res.status).toBe(201);
    expect(res.body.referenceCode).toMatch(/^RI-[A-HJKMNP-Z2-9]{10}$/);
    expect(res.body.totalPriceIsk).toBe(39800);
    expect(res.body.status).toBe("confirmed");
    expect(res.body.activitySlug).toBe("glacier-hike");
    expect(JSON.stringify(res.body)).not.toContain("example.com");
  });

  it("gives a different code to every booking", async () => {
    const first = await book(validBooking);
    const second = await book(validBooking);
    expect(first.body.referenceCode).not.toBe(second.body.referenceCode);
  });

  it("rejects invalid bodies with a 400", async () => {
    const bad: Record<string, object> = {
      "missing slug": { ...validBooking, activitySlug: undefined },
      "guests as text": { ...validBooking, guests: "2" },
      "zero guests": { ...validBooking, guests: 0 },
      "too many guests": { ...validBooking, guests: 11 },
      "decimal guests": { ...validBooking, guests: 1.5 },
      "negative guests": { ...validBooking, guests: -1 },
      "past date": { ...validBooking, date: "2026-11-23" },
      "impossible date": { ...validBooking, date: "2026-02-30" },
      "wrong format": { ...validBooking, date: "10/12/2026" },
      "too far away": { ...validBooking, date: "2028-01-01" },
      "blank name": { ...validBooking, customerName: "   " },
      "null name": { ...validBooking, customerName: null },
      "long name": { ...validBooking, customerName: "a".repeat(101) },
      "bad email": { ...validBooking, customerEmail: "not-an-email" },
      "extra status": { ...validBooking, status: "cancelled" },
      "extra price": { ...validBooking, totalPriceIsk: 1 },
    };
    for (const [label, body] of Object.entries(bad)) {
      const res = await book(body);
      expect(res.status, label).toBe(400);
      expect(res.body.error.code, label).toBe("invalid_body");
    }
  });

  it("rejects a request without a body", async () => {
    const res = await request(app).post("/api/bookings");
    expect(res.status).toBe(400);
  });

  it("accepts today and the last allowed day, and rejects the day after", async () => {
    expect((await book({ ...validBooking, date: "2026-11-24" })).status).toBe(201);
    expect((await book({ ...validBooking, date: "2027-11-24" })).status).toBe(201);
    expect((await book({ ...validBooking, date: "2027-11-25" })).status).toBe(400);
  });

  it("returns 404 for unknown activities", async () => {
    const res = await book({ ...validBooking, activitySlug: "nope" });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("activity_not_found");
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/bookings")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_json");
  });

  it("returns 413 for oversized bodies", async () => {
    const res = await book({ ...validBooking, customerName: "a".repeat(20000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("payload_too_large");
  });

  it("stores hostile text safely", async () => {
    const res = await book({ ...validBooking, customerName: "Robert'); DROP TABLE bookings;--" });
    expect(res.status).toBe(201);
    const row = db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as unknown as { n: number };
    expect(row.n).toBe(1);
  });
});

describe("capacity", () => {
  const iceCave = { ...validBooking, activitySlug: "ice-cave-visit", date: "2026-12-15" };

  it("never sells more spots than the activity allows", async () => {
    expect((await book({ ...iceCave, guests: 10 })).status).toBe(201);

    const tooMany = await book({ ...iceCave, guests: 7 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe("not_enough_capacity");

    expect((await book({ ...iceCave, guests: 6 })).status).toBe(201);

    const full = await book({ ...iceCave, guests: 1 });
    expect(full.status).toBe(409);
    expect(full.body.error.message).toContain("sold out");

    expect((await book({ ...iceCave, date: "2026-12-16", guests: 1 })).status).toBe(201);
  });
});

describe("GET /api/activities/:slug/availability", () => {
  it("reports the remaining spots", async () => {
    await book({ ...validBooking, activitySlug: "ice-cave-visit", date: "2026-12-15", guests: 10 });
    const res = await request(app).get(
      "/api/activities/ice-cave-visit/availability?date=2026-12-15",
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ date: "2026-12-15", maxGuests: 16, booked: 10, available: 6 });
  });

  it("rejects invalid dates and unknown activities", async () => {
    const badDate = await request(app).get(
      "/api/activities/glacier-hike/availability?date=2026-02-30",
    );
    expect(badDate.status).toBe(400);
    const missing = await request(app).get("/api/activities/glacier-hike/availability");
    expect(missing.status).toBe(400);
    const unknown = await request(app).get("/api/activities/nope/availability?date=2026-12-10");
    expect(unknown.status).toBe(404);
  });
});

describe("POST /api/bookings/lookup", () => {
  it("returns the booking for the right code and email, ignoring case", async () => {
    const created = await book(validBooking);
    const res = await lookup({
      referenceCode: created.body.referenceCode.toLowerCase(),
      customerEmail: "ANA@example.com",
    });
    expect(res.status).toBe(200);
    expect(res.body.referenceCode).toBe(created.body.referenceCode);
    expect(JSON.stringify(res.body)).not.toContain("example.com");
  });

  it("gives the same answer for a wrong email and a wrong code", async () => {
    const created = await book(validBooking);
    const wrongEmail = await lookup({
      referenceCode: created.body.referenceCode,
      customerEmail: "other@example.com",
    });
    const wrongCode = await lookup({
      referenceCode: "RI-AAAAAAAAAA",
      customerEmail: "ana@example.com",
    });
    expect(wrongEmail.status).toBe(404);
    expect(wrongCode.status).toBe(404);
    expect(wrongEmail.body).toEqual(wrongCode.body);
  });

  it("rejects malformed lookups", async () => {
    for (const body of [{}, { referenceCode: "RI-X" }, { customerEmail: "ana@example.com" }]) {
      const res = await lookup(body);
      expect(res.status).toBe(400);
    }
  });
});
