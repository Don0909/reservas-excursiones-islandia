import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./connection.js";
import { schemaSql } from "./schema.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "reservas-"));
  path = join(dir, "test.sqlite");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("check-in migration", () => {
  it("adds an empty check-in time to bookings already in an old database", () => {
    const old = new DatabaseSync(path);
    old.exec(schemaSql);
    old.exec(
      `INSERT INTO activities (id, slug, title, description, category, price_isk, duration_minutes, max_guests_per_day)
       VALUES (4, 'glacier-hike', 't', 'd', 'adventure', 100, 60, 10);
       INSERT INTO bookings (reference_code, activity_id, date, guests, customer_name, customer_email)
       VALUES ('RI-OLD', 4, '2027-01-04', 2, 'Old Guest', 'old@example.com');`,
    );
    old.close();

    const db = openDatabase(path);
    const row = db
      .prepare("SELECT checked_in_at FROM bookings WHERE reference_code = 'RI-OLD'")
      .get() as unknown as { checked_in_at: string | null };
    expect(row.checked_in_at).toBeNull();
    db.close();
  });
});
