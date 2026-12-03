import request from "supertest";
import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { seedDemoBookings } from "./db/demoBookings.js";
import { seedActivities } from "./db/seed.js";
import { seaConditionsFor } from "./lib/seaConditions.js";
import { createBooking } from "./repositories/bookings.js";

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  seedActivities(db);
  app = createApp(db, { now: () => new Date("2027-01-04T12:00:00Z") });
});

function book(slug: string, date: string, guests: number, email = "test@example.com") {
  const result = createBooking(db, {
    activitySlug: slug,
    date,
    guests,
    customerName: "Private Name",
    customerEmail: email,
  });
  if (result.status !== "created") throw new Error(result.status);
  return result.booking;
}

describe("GET /api/operator/overview", () => {
  it("covers 14 days from today by default", async () => {
    const res = await request(app).get("/api/operator/overview");
    expect(res.status).toBe(200);
    expect(res.body.from).toBe("2027-01-04");
    expect(res.body.to).toBe("2027-01-17");
    expect(res.body.days).toHaveLength(14);
    expect(res.body.activities).toHaveLength(8);
  });

  it("accepts another start date and number of days", async () => {
    const res = await request(app)
      .get("/api/operator/overview")
      .query({ from: "2027-02-27", days: "3" });
    expect(res.status).toBe(200);
    expect(res.body.days.map((d: { date: string }) => d.date)).toEqual([
      "2027-02-27",
      "2027-02-28",
      "2027-03-01",
    ]);
  });

  it("adds up guests, bookings and revenue per activity and day", async () => {
    book("glacier-hike", "2027-01-05", 3);
    book("glacier-hike", "2027-01-05", 2, "other@example.com");
    book("glacier-hike", "2027-01-06", 1);

    const res = await request(app).get("/api/operator/overview");
    const day = res.body.days.find((d: { date: string }) => d.date === "2027-01-05");
    const glacier = day.activities.find((a: { slug: string }) => a.slug === "glacier-hike");
    expect(glacier).toMatchObject({ guests: 5, bookings: 2, revenueIsk: 5 * 19900 });

    const empty = day.activities.find((a: { slug: string }) => a.slug === "ice-cave-visit");
    expect(empty).toMatchObject({ guests: 0, bookings: 0, revenueIsk: 0 });
  });

  it("leaves out cancelled bookings", async () => {
    const booking = book("glacier-hike", "2027-01-05", 4);
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE reference_code = ?").run(
      booking.referenceCode,
    );
    const res = await request(app).get("/api/operator/overview");
    const day = res.body.days[1];
    expect(day.activities.find((a: { slug: string }) => a.slug === "glacier-hike").guests).toBe(0);
  });

  it("gives the sea conditions and a status only for boat trips", async () => {
    const res = await request(app).get("/api/operator/overview");
    const day = res.body.days[0];
    expect(day.sea).toEqual(seaConditionsFor("2027-01-04"));

    const statusOf = (slug: string) =>
      day.activities.find((a: { slug: string }) => a.slug === slug).seaStatus;
    expect(["go", "caution", "no-go"]).toContain(statusOf("coastal-rib-speedboat"));
    expect(["go", "caution", "no-go"]).toContain(statusOf("whale-watching-reykjavik"));
    expect(statusOf("glacier-hike")).toBeNull();
  });

  it("never exposes customer names or emails", async () => {
    book("glacier-hike", "2027-01-05", 3, "secret.person@example.com");
    seedDemoBookings(db, new Date("2027-01-04T00:00:00Z"), 14);
    const res = await request(app).get("/api/operator/overview");
    expect(res.text).not.toContain("Private Name");
    expect(res.text).not.toContain("secret.person");
    expect(res.text).not.toContain("@example.com");
    expect(res.text).not.toContain("Demo guest");
  });

  it.each([
    [{ days: "0" }, "days"],
    [{ days: "32" }, "days"],
    [{ days: "two" }, "days"],
    [{ from: "2027-02-30" }, "from"],
    [{ from: "04/01/2027" }, "from"],
  ])("rejects %o", async (query, field) => {
    const res = await request(app).get("/api/operator/overview").query(query);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_query");
    expect(res.body.error.details[0].field).toBe(field);
  });
});
