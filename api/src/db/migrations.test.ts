import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./connection.js";
import { latestVersion } from "./migrations.js";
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

function userVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as unknown as { user_version: number };
  return Number(row.user_version);
}

function bookingColumns(db: DatabaseSync): string[] {
  const rows = db.prepare("PRAGMA table_info(bookings)").all() as unknown as { name: string }[];
  return rows.map((row) => row.name);
}

const insertActivity =
  "INSERT INTO activities (id, slug, title, description, category, price_isk, duration_minutes, max_guests_per_day) VALUES (1, 'a', 't', 'd', 'nature', 100, 60, 10)";

describe("migrations", () => {
  it("upgrades a database created before idempotency keys existed", () => {
    const old = new DatabaseSync(path);
    old.exec(schemaSql);
    old.exec(insertActivity);
    old.exec(
      "INSERT INTO bookings (reference_code, activity_id, date, guests, customer_name, customer_email) VALUES ('OLD', 1, '2027-01-10', 2, 'Ana', 'ana@example.com')",
    );
    expect(bookingColumns(old)).not.toContain("idempotency_key");
    old.close();

    const db = openDatabase(path);
    expect(bookingColumns(db)).toContain("idempotency_key");
    expect(userVersion(db)).toBe(latestVersion);

    const row = db
      .prepare("SELECT reference_code, idempotency_key FROM bookings")
      .get() as unknown as { reference_code: string; idempotency_key: string | null };
    expect(row.reference_code).toBe("OLD");
    expect(row.idempotency_key).toBeNull();
    db.close();
  });

  it("is safe to run again and again", () => {
    openDatabase(path).close();
    const db = openDatabase(path);
    expect(userVersion(db)).toBe(latestVersion);
    db.close();
  });

  it("enforces unique keys but allows many bookings without one", () => {
    const db = openDatabase(path);
    db.exec(insertActivity);
    const insert = (code: string, key: string | null) =>
      db
        .prepare(
          `INSERT INTO bookings
            (reference_code, activity_id, date, guests, customer_name, customer_email, idempotency_key)
           VALUES (?, 1, '2027-01-10', 1, 'A', 'a@example.com', ?)`,
        )
        .run(code, key);

    expect(() => {
      insert("A1", null);
      insert("A2", null);
      insert("A3", "key-1");
    }).not.toThrow();
    expect(() => insert("A4", "key-1")).toThrow();
    db.close();
  });
});
