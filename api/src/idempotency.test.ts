import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { seedActivities } from "./db/seed.js";
import { createBooking } from "./repositories/bookings.js";

const NOW = new Date("2026-11-24T12:00:00Z");
const KEY = "3f1c2a54-9b7e-4d1a-8c55-0a1b2c3d4e5f";
const OTHER_KEY = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";

const body = {
  activitySlug: "glacier-hike",
  date: "2026-12-10",
  guests: 2,
  customerName: "Ana",
  customerEmail: "ana@example.com",
};

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  seedActivities(db);
  app = createApp(db, { now: () => NOW });
});

function book(payload: object, key?: string) {
  const req = request(app).post("/api/bookings");
  if (key !== undefined) req.set("Idempotency-Key", key);
  return req.send(payload);
}

function countBookings(): number {
  const row = db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as unknown as { n: number };
  return row.n;
}

describe("Idempotency-Key", () => {
  it("returns the original booking when the same request is repeated", async () => {
    const first = await book(body, KEY);
    expect(first.status).toBe(201);

    const second = await book(body, KEY);
    expect(second.status).toBe(200);
    expect(second.headers["idempotent-replayed"]).toBe("true");
    expect(second.body.referenceCode).toBe(first.body.referenceCode);
    expect(countBookings()).toBe(1);

    const availability = await request(app).get(
      "/api/activities/glacier-hike/availability?date=2026-12-10",
    );
    expect(availability.body.booked).toBe(2);
  });

  it("still returns the original booking when the activity became sold out", async () => {
    const iceCave = { ...body, activitySlug: "ice-cave-visit", date: "2026-12-15" };
    const first = await book({ ...iceCave, guests: 10 }, KEY);
    expect(first.status).toBe(201);
    expect((await book({ ...iceCave, guests: 6, customerEmail: "other@example.com" })).status).toBe(
      201,
    );

    const replay = await book({ ...iceCave, guests: 10 }, KEY);
    expect(replay.status).toBe(200);
    expect(replay.body.referenceCode).toBe(first.body.referenceCode);
    expect((await book({ ...iceCave, guests: 1 })).status).toBe(409);
  });

  it("rejects the same key with different data and creates nothing", async () => {
    await book(body, KEY);

    const res = await book({ ...body, guests: 3 }, KEY);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("idempotency_key_reused");
    expect(countBookings()).toBe(1);
  });

  it("rejects the same key for a different activity", async () => {
    await book(body, KEY);

    const res = await book({ ...body, activitySlug: "ice-cave-visit" }, KEY);
    expect(res.status).toBe(422);
    expect(countBookings()).toBe(1);
  });

  it("creates separate bookings for different keys", async () => {
    const first = await book(body, KEY);
    const second = await book(body, OTHER_KEY);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.referenceCode).not.toBe(second.body.referenceCode);
    expect(countBookings()).toBe(2);
  });

  it("rejects invalid keys with a 400", async () => {
    for (const key of ["abc", "key with spaces!!!!!!", "a".repeat(65), "bad/key/bad/key/bad/key"]) {
      const res = await book(body, key);
      expect(res.status, key).toBe(400);
      expect(res.body.error.code, key).toBe("invalid_idempotency_key");
    }
    expect(countBookings()).toBe(0);
  });
});

describe("Idempotency-Key with two connections to the same file", () => {
  let dir: string;
  let connectionA: DatabaseSync;
  let connectionB: DatabaseSync;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "reservas-"));
    const path = join(dir, "test.sqlite");
    connectionA = openDatabase(path);
    seedActivities(connectionA);
    connectionB = openDatabase(path);
  });

  afterEach(() => {
    connectionA.close();
    connectionB.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("detects a replay made through another connection", () => {
    const input = { ...body, idempotencyKey: KEY };
    const first = createBooking(connectionA, input);
    expect(first.status).toBe("created");

    const replay = createBooking(connectionB, input);
    expect(replay.status).toBe("already_created");
    if (first.status === "created" && replay.status === "already_created") {
      expect(replay.booking.referenceCode).toBe(first.booking.referenceCode);
    }

    expect(createBooking(connectionB, { ...input, guests: 5 }).status).toBe(
      "idempotency_key_reused",
    );
  });
});
