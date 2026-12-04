import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./connection.js";
import { schemaSql } from "./schema.js";
import { seedActivities } from "./seed.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "reservas-"));
  path = join(dir, "test.sqlite");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function waveLimits(db: DatabaseSync): Record<string, number | null> {
  const rows = db.prepare("SELECT slug, max_wave_height_m FROM activities").all() as unknown as {
    slug: string;
    max_wave_height_m: number | null;
  }[];
  return Object.fromEntries(rows.map((row) => [row.slug, row.max_wave_height_m]));
}

describe("wave limit migration", () => {
  it("adds the limit to boat trips already in an old database", () => {
    const old = new DatabaseSync(path);
    old.exec(schemaSql);
    old.exec(
      `INSERT INTO activities (id, slug, title, description, category, price_isk, duration_minutes, max_guests_per_day)
       VALUES (3, 'whale-watching-reykjavik', 't', 'd', 'whales', 100, 60, 10),
              (4, 'glacier-hike', 't', 'd', 'adventure', 100, 60, 10)`,
    );
    old.close();

    const db = openDatabase(path);
    expect(waveLimits(db)).toEqual({
      "whale-watching-reykjavik": 3,
      "glacier-hike": null,
    });
    db.close();
  });

  it("stores the limit from the seed in a new database", () => {
    const db = openDatabase(":memory:");
    seedActivities(db);
    const limits = waveLimits(db);
    expect(limits["whale-watching-reykjavik"]).toBe(3);
    expect(limits["glacier-hike"]).toBeNull();
    db.close();
  });

  it("rejects a limit of 0 or below", () => {
    const db = openDatabase(":memory:");
    seedActivities(db);
    const update = (value: number) =>
      db.prepare("UPDATE activities SET max_wave_height_m = ? WHERE id = 1").run(value);
    expect(() => update(0)).toThrow();
    expect(() => update(-1)).toThrow();
    expect(() => update(1.5)).not.toThrow();
    db.close();
  });
});
