import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findBooking } from "../repositories/bookings.js";
import { openDatabase } from "./connection.js";
import { schemaSql } from "./schema.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "reservas-"));
  path = join(dir, "test.sqlite");

  const old = new DatabaseSync(path);
  old.exec(schemaSql);
  old.exec(
    "INSERT INTO activities (id, slug, title, description, category, price_isk, duration_minutes, max_guests_per_day) VALUES (1, 'a', 't', 'd', 'nature', 100, 60, 10)",
  );
  old.exec(
    "INSERT INTO bookings (reference_code, activity_id, date, guests, customer_name, customer_email) VALUES ('OLD', 1, '2027-01-10', 2, 'Ana', 'ana@example.com')",
  );
  old.close();
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("price migration", () => {
  it("fills in the price of bookings made before the column existed", () => {
    const db = openDatabase(path);
    const row = db
      .prepare("SELECT unit_price_isk FROM bookings WHERE reference_code = 'OLD'")
      .get() as unknown as { unit_price_isk: number | null };
    expect(row.unit_price_isk).toBe(100);
    db.close();
  });

  it("keeps the migrated total when the activity price changes afterwards", () => {
    const db = openDatabase(path);
    db.exec("UPDATE activities SET price_isk = 999 WHERE id = 1");
    expect(findBooking(db, "OLD", "ana@example.com")?.totalPriceIsk).toBe(200);
    db.close();
  });
});
