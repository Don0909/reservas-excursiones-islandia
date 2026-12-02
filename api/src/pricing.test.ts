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

describe("booking totals", () => {
  it("keep the price the customer was shown, even if the activity price changes later", async () => {
    const created = await request(app).post("/api/bookings").send({
      activitySlug: "glacier-hike",
      date: "2026-12-10",
      guests: 2,
      customerName: "Ana",
      customerEmail: "ana@example.com",
    });
    expect(created.body.totalPriceIsk).toBe(39800);

    db.prepare("UPDATE activities SET price_isk = 99999 WHERE slug = 'glacier-hike'").run();

    const lookup = await request(app).post("/api/bookings/lookup").send({
      referenceCode: created.body.referenceCode,
      customerEmail: "ana@example.com",
    });
    expect(lookup.status).toBe(200);
    expect(lookup.body.totalPriceIsk).toBe(39800);
  });
});
