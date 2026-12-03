import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { seedActivities } from "./db/seed.js";

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  seedActivities(db);
  app = createApp(db);
});

describe("GET /api/health", () => {
  it("responds with status ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("GET /api/activities", () => {
  it("returns every activity with the expected shape", async () => {
    const res = await request(app).get("/api/activities");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    expect(res.body[0]).toMatchObject({
      slug: "northern-lights-hunt",
      priceIsk: 12900,
      durationMinutes: 240,
    });
  });

  it("filters by category", async () => {
    const res = await request(app).get("/api/activities?category=nature");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });

  it("filters by maximum price", async () => {
    const res = await request(app).get("/api/activities?maxPrice=12000");
    expect(res.body.map((a: { slug: string }) => a.slug)).toEqual([
      "whale-watching-reykjavik",
      "geothermal-pool-evening",
    ]);
  });

  it("searches ignoring accents and case", async () => {
    const res = await request(app).get("/api/activities?search=REYKJAVIK");
    expect(res.body.map((a: { slug: string }) => a.slug)).toEqual(["whale-watching-reykjavik"]);
  });

  it("rejects invalid query parameters with a 400", async () => {
    const badQueries = [
      "category=hacker",
      "category=nature&category=aurora",
      "maxPrice=abc",
      "maxPrice=-5",
      "maxPrice=0",
      "maxPrice=1.5",
      "maxPrice=",
      "maxPrice=99999999999999999999",
      `search=${"a".repeat(101)}`,
    ];
    for (const query of badQueries) {
      const res = await request(app).get(`/api/activities?${query}`);
      expect(res.status, query).toBe(400);
    }
  });

  it("uses a consistent error format", async () => {
    const res = await request(app).get("/api/activities?maxPrice=abc");
    expect(res.body.error.code).toBe("invalid_query");
    expect(res.body.error.details[0].field).toBe("maxPrice");
  });

  it("is not vulnerable to SQL injection through the search", async () => {
    const res = await request(app)
      .get("/api/activities")
      .query({ search: "'; DROP TABLE activities; --" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    const after = await request(app).get("/api/activities");
    expect(after.body).toHaveLength(8);
  });
});

describe("GET /api/activities/:slug", () => {
  it("returns an existing activity", async () => {
    const res = await request(app).get("/api/activities/glacier-hike");
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Glacier Hike");
  });

  it("returns 404 for unknown slugs", async () => {
    for (const slug of ["nope", "constructor", "GLACIER-HIKE"]) {
      const res = await request(app).get(`/api/activities/${slug}`);
      expect(res.status, slug).toBe(404);
      expect(res.body.error.code).toBe("activity_not_found");
    }
  });
});

describe("errors", () => {
  it("returns a JSON 404 for unknown API routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("route_not_found");
  });

  it("returns a generic 500 without leaking internal details", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    db.close();
    const res = await request(app).get("/api/activities");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "internal_error", message: "Something went wrong on our side." },
    });
    spy.mockRestore();
  });
});
