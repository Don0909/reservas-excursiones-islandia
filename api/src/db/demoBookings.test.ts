import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { createBooking, getAvailability } from "../repositories/bookings.js";
import { openDatabase } from "./connection.js";
import { buildDemoBookings, seedDemoBookings } from "./demoBookings.js";
import { seedActivities } from "./seed.js";
import { seedData } from "./seedData.js";

const from = new Date("2027-01-04T10:00:00Z");
const activities = seedData.map((a) => ({
  id: a.id,
  slug: a.slug,
  priceIsk: a.priceIsk,
  maxGuestsPerDay: a.maxGuestsPerDay,
}));

describe("buildDemoBookings", () => {
  it("returns the same bookings every time", () => {
    expect(buildDemoBookings(activities, from, 14)).toEqual(
      buildDemoBookings(activities, from, 14),
    );
  });

  // Mismos valores que en web/src/demo/simulation.test.ts: la demo debe dar lo mismo.
  it("keeps the reference totals shared with the web demo", () => {
    const bookings = buildDemoBookings(activities, from, 14);
    expect(bookings).toHaveLength(785);
    expect(bookings.reduce((sum, b) => sum + b.guests, 0)).toBe(2493);
    expect(bookings[0]?.referenceCode).toBe("DEMO-1-2027-01-04-1");
  });

  it("covers every day in the range and nothing outside it", () => {
    const dates = new Set(buildDemoBookings(activities, from, 14).map((b) => b.date));
    expect(dates.size).toBe(14);
    expect([...dates].sort()[0]).toBe("2027-01-04");
    expect([...dates].sort().at(-1)).toBe("2027-01-17");
  });

  it("never goes over the capacity of a day", () => {
    const totals = new Map<string, number>();
    for (const b of buildDemoBookings(activities, from, 14)) {
      const key = `${b.activityId}|${b.date}`;
      totals.set(key, (totals.get(key) ?? 0) + b.guests);
    }
    for (const [key, guests] of totals) {
      const activityId = Number(key.split("|")[0]);
      const max = activities.find((a) => a.id === activityId)?.maxGuestsPerDay ?? 0;
      expect(guests).toBeLessThanOrEqual(max);
    }
  });

  it("uses small groups and only fictional contact details", () => {
    for (const b of buildDemoBookings(activities, from, 14)) {
      expect(b.guests).toBeGreaterThanOrEqual(1);
      expect(b.guests).toBeLessThanOrEqual(6);
      expect(b.customerName).toMatch(/^Demo guest \d+$/);
      expect(b.customerEmail).toMatch(/@example\.com$/);
    }
  });
});

describe("seedDemoBookings", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = openDatabase(":memory:");
    seedActivities(db);
  });

  it("inserts the bookings once and is safe to repeat", () => {
    const inserted = seedDemoBookings(db, from, 14);
    expect(inserted).toBeGreaterThan(0);
    expect(seedDemoBookings(db, from, 14)).toBe(0);
  });

  it("leaves alone a day that already has real bookings", () => {
    const real = createBooking(db, {
      activitySlug: "glacier-hike",
      date: "2027-01-05",
      guests: 10,
      customerName: "Test",
      customerEmail: "test@example.com",
    });
    expect(real.status).toBe("created");

    seedDemoBookings(db, from, 14);
    expect(getAvailability(db, "glacier-hike", "2027-01-05")?.booked).toBe(10);
    expect(getAvailability(db, "glacier-hike", "2027-01-06")?.booked).toBeGreaterThan(0);
  });
});
