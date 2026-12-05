import request from "supertest";
import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { seedActivities } from "./db/seed.js";
import { createBooking } from "./repositories/bookings.js";

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;
const NOW = "2027-01-04T12:00:00.000Z";

beforeEach(() => {
  db = openDatabase(":memory:");
  seedActivities(db);
  app = createApp(db, { now: () => new Date(NOW) });
});

function book(slug: string, date: string, guests: number, name: string) {
  const result = createBooking(db, {
    activitySlug: slug,
    date,
    guests,
    customerName: name,
    customerEmail: `${name.toLowerCase().replace(/\W/g, "")}@example.com`,
  });
  if (result.status !== "created") throw new Error(result.status);
  return result.booking;
}

describe("GET /api/guide/departures", () => {
  it("lists today's tours with bookings, with guests on board and the sea for boats", async () => {
    book("whale-watching-reykjavik", "2027-01-04", 3, "Ana");
    book("whale-watching-reykjavik", "2027-01-04", 2, "Bo");
    book("glacier-hike", "2027-01-04", 1, "Cy");
    book("glacier-hike", "2027-01-05", 4, "Di");

    const res = await request(app).get("/api/guide/departures");
    expect(res.status).toBe(200);
    expect(res.body.date).toBe("2027-01-04");
    expect(res.body.sea.waveHeightM).toEqual(expect.any(Number));
    expect(res.body.departures).toEqual([
      expect.objectContaining({
        slug: "whale-watching-reykjavik",
        guests: 5,
        bookings: 2,
        checkedInGuests: 0,
        checkedInBookings: 0,
        maxWaveHeightM: 3,
        seaStatus: expect.stringMatching(/^(go|caution|no-go)$/),
      }),
      expect.objectContaining({ slug: "glacier-hike", guests: 1, seaStatus: null }),
    ]);
  });

  it("rejects a date that does not exist", async () => {
    const res = await request(app).get("/api/guide/departures").query({ date: "2027-02-30" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_query");
  });
});

describe("GET /api/guide/departures/:slug", () => {
  it("lists the bookings to check in by name, without emails", async () => {
    book("glacier-hike", "2027-01-04", 2, "Zoe");
    book("glacier-hike", "2027-01-04", 1, "adam");

    const res = await request(app).get("/api/guide/departures/glacier-hike");
    expect(res.status).toBe(200);
    expect(res.body.departure).toMatchObject({ title: "Glacier Hike", guests: 3, bookings: 2 });
    expect(res.body.bookings.map((b: { customerName: string }) => b.customerName)).toEqual([
      "adam",
      "Zoe",
    ]);
    expect(res.body.bookings[0]).toEqual({
      referenceCode: expect.stringMatching(/^RI-/),
      customerName: "adam",
      guests: 1,
      checkedInAt: null,
    });
    expect(JSON.stringify(res.body)).not.toContain("@");
  });

  it("answers 404 for a tour with no bookings that day", async () => {
    const res = await request(app).get("/api/guide/departures/glacier-hike");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("departure_not_found");
  });
});

describe("PUT /api/bookings/:code/check-in", () => {
  it("checks a booking in, counts it on the departure, and can take it back", async () => {
    const booking = book("glacier-hike", "2027-01-04", 2, "Ana");

    const checked = await request(app)
      .put(`/api/bookings/${booking.referenceCode.toLowerCase()}/check-in`)
      .send({ checkedIn: true });
    expect(checked.status).toBe(200);
    expect(checked.body).toEqual({ referenceCode: booking.referenceCode, checkedInAt: NOW });

    const list = await request(app).get("/api/guide/departures");
    expect(list.body.departures[0]).toMatchObject({ checkedInGuests: 2, checkedInBookings: 1 });

    const undone = await request(app)
      .put(`/api/bookings/${booking.referenceCode}/check-in`)
      .send({ checkedIn: false });
    expect(undone.body.checkedInAt).toBeNull();
  });

  it("is safe to send twice and keeps the earliest time, as an offline phone may sync late", async () => {
    const booking = book("glacier-hike", "2027-01-04", 2, "Ana");
    const url = `/api/bookings/${booking.referenceCode}/check-in`;

    await request(app).put(url).send({ checkedIn: true, at: "2027-01-04T11:50:00Z" });
    const again = await request(app).put(url).send({ checkedIn: true, at: "2027-01-04T11:55:00Z" });
    expect(again.body.checkedInAt).toBe("2027-01-04T11:50:00.000Z");

    const earlier = await request(app)
      .put(url)
      .send({ checkedIn: true, at: "2027-01-04T11:40:00+00:00" });
    expect(earlier.body.checkedInAt).toBe("2027-01-04T11:40:00.000Z");
  });

  it("refuses a time in the future, an unknown field and an unknown or cancelled booking", async () => {
    const booking = book("glacier-hike", "2027-01-04", 2, "Ana");
    const url = `/api/bookings/${booking.referenceCode}/check-in`;

    const future = await request(app)
      .put(url)
      .send({ checkedIn: true, at: "2027-01-05T00:00:00Z" });
    expect(future.status).toBe(400);
    expect(future.body.error.details[0].field).toBe("at");

    const extra = await request(app).put(url).send({ checkedIn: true, guests: 9 });
    expect(extra.status).toBe(400);

    const unknown = await request(app)
      .put("/api/bookings/RI-NOPE/check-in")
      .send({ checkedIn: true });
    expect(unknown.status).toBe(404);

    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE reference_code = ?").run(
      booking.referenceCode,
    );
    const cancelled = await request(app).put(url).send({ checkedIn: true });
    expect(cancelled.status).toBe(409);
    expect(cancelled.body.error.code).toBe("booking_cancelled");
  });
});
