import { describe, expect, it } from "vitest";
import { addDays, isRealDate, toIsoDate } from "./dates.js";

describe("isRealDate", () => {
  it("accepts real dates, including leap days", () => {
    for (const value of ["2026-12-10", "2028-02-29"]) {
      expect(isRealDate(value), value).toBe(true);
    }
  });

  it("rejects impossible dates and wrong formats", () => {
    const bad = [
      "2027-02-29",
      "2026-13-01",
      "2026-02-30",
      "26-12-10",
      "10/12/2026",
      "2026-12-10T10:00:00Z",
      "",
      " 2026-12-10",
    ];
    for (const value of bad) {
      expect(isRealDate(value), value).toBe(false);
    }
  });
});

describe("date helpers", () => {
  it("formats and adds days", () => {
    const start = new Date("2026-11-24T12:00:00Z");
    expect(toIsoDate(start)).toBe("2026-11-24");
    expect(toIsoDate(addDays(start, 365))).toBe("2027-11-24");
  });
});
