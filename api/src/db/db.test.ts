import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { findActivityBySlug, listActivities } from "../repositories/activities.js";
import { openDatabase } from "./connection.js";
import { seedActivities } from "./seed.js";
import { withTransaction } from "./transaction.js";

let db: DatabaseSync;

beforeEach(() => {
  db = openDatabase(":memory:");
});

const insertActivity = (price: number, category = "nature", slug = "x") =>
  db
    .prepare(
      `INSERT INTO activities
        (slug, title, description, category, price_isk, duration_minutes, max_guests_per_day)
       VALUES (?, 't', 'd', ?, ?, 60, 10)`,
    )
    .run(slug, category, price);

describe("schema constraints", () => {
  it("rejects a price of 0 or a negative price", () => {
    expect(() => insertActivity(0)).toThrow();
    expect(() => insertActivity(-5)).toThrow();
  });

  it("rejects an unknown category", () => {
    expect(() => insertActivity(100, "hacker")).toThrow();
  });

  it("rejects a duplicated slug", () => {
    insertActivity(100, "nature", "same");
    expect(() => insertActivity(100, "nature", "same")).toThrow();
  });

  it("rejects bookings for activities that do not exist", () => {
    expect(() =>
      db
        .prepare(
          `INSERT INTO bookings (reference_code, activity_id, date, guests, customer_name, customer_email)
           VALUES ('ABC', 999, '2027-01-10', 2, 'Test', 'test@example.com')`,
        )
        .run(),
    ).toThrow();
  });

  it("rejects invalid guests and dates in bookings", () => {
    seedActivities(db);
    const insert = (date: string, guests: number) =>
      db
        .prepare(
          `INSERT INTO bookings (reference_code, activity_id, date, guests, customer_name, customer_email)
           VALUES (?, 1, ?, ?, 'Test', 'test@example.com')`,
        )
        .run(`REF-${date}-${guests}`, date, guests);

    expect(() => insert("2027-01-10", 0)).toThrow();
    expect(() => insert("10/01/2027", 2)).toThrow();
    expect(() => insert("2027-01-10", 2)).not.toThrow();
  });
});

describe("seedActivities", () => {
  it("inserts the activities once and is safe to repeat", () => {
    expect(seedActivities(db)).toBe(8);
    expect(seedActivities(db)).toBe(0);
    expect(listActivities(db)).toHaveLength(8);
  });
});

describe("withTransaction", () => {
  it("rolls back everything when something fails", () => {
    expect(() =>
      withTransaction(db, () => {
        insertActivity(100, "nature", "a");
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(listActivities(db)).toHaveLength(0);
  });
});

describe("listActivities", () => {
  beforeEach(() => {
    seedActivities(db);
  });

  it("filters by category and price", () => {
    expect(listActivities(db, { category: "nature" })).toHaveLength(3);
    expect(listActivities(db, { maxPrice: 12000 }).map((a) => a.slug)).toEqual([
      "whale-watching-reykjavik",
      "geothermal-pool-evening",
    ]);
  });

  it("search ignores accents and case", () => {
    expect(listActivities(db, { search: "REYKJAVIK" }).map((a) => a.slug)).toEqual([
      "whale-watching-reykjavik",
    ]);
  });

  it("is not vulnerable to SQL injection", () => {
    const attack = "'; DROP TABLE activities; --";
    expect(listActivities(db, { search: attack })).toEqual([]);
    expect(findActivityBySlug(db, attack)).toBeUndefined();
    expect(findActivityBySlug(db, "' OR '1'='1")).toBeUndefined();
    expect(listActivities(db)).toHaveLength(8);
  });
});

describe("findActivityBySlug", () => {
  it("finds an activity and returns undefined for unknown slugs", () => {
    seedActivities(db);
    expect(findActivityBySlug(db, "glacier-hike")?.priceIsk).toBe(19900);
    expect(findActivityBySlug(db, "nope")).toBeUndefined();
  });
});
