import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBooking } from "../repositories/bookings.js";
import { openDatabase } from "./connection.js";
import { seedActivities } from "./seed.js";

let dir: string;
let path: string;
let connectionA: DatabaseSync;
let connectionB: DatabaseSync;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "reservas-"));
  path = join(dir, "test.sqlite");
  connectionA = openDatabase(path);
  seedActivities(connectionA);
  connectionB = openDatabase(path);
});

afterEach(() => {
  connectionA.close();
  connectionB.close();
  rmSync(dir, { recursive: true, force: true });
});

const booking = (guests: number) => ({
  activitySlug: "ice-cave-visit",
  date: "2026-12-15",
  guests,
  customerName: "Test",
  customerEmail: "test@example.com",
});

describe("two connections to the same database file", () => {
  it("never sell more spots than the capacity of 16", () => {
    expect(createBooking(connectionA, booking(10)).status).toBe("created");

    const tooMany = createBooking(connectionB, booking(7));
    expect(tooMany).toEqual({ status: "not_enough_capacity", available: 6 });

    expect(createBooking(connectionB, booking(6)).status).toBe("created");
    expect(createBooking(connectionA, booking(1))).toEqual({
      status: "not_enough_capacity",
      available: 0,
    });
  });

  it("block each other's writes while a transaction is open", () => {
    const rawConnection = new DatabaseSync(path);
    connectionA.exec("BEGIN IMMEDIATE");
    expect(() => rawConnection.exec("BEGIN IMMEDIATE")).toThrow();

    connectionA.exec("ROLLBACK");
    expect(() => {
      rawConnection.exec("BEGIN IMMEDIATE");
      rawConnection.exec("ROLLBACK");
    }).not.toThrow();
    rawConnection.close();
  });
});
