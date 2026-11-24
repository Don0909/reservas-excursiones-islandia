import { describe, it, expect } from "vitest";
import { activities } from "./activities";

describe("activities data", () => {
  it("has unique ids and slugs", () => {
    const ids = new Set(activities.map((a) => a.id));
    const slugs = new Set(activities.map((a) => a.slug));
    expect(ids.size).toBe(activities.length);
    expect(slugs.size).toBe(activities.length);
  });

  it("has positive integer prices, durations and capacities", () => {
    for (const a of activities) {
      expect(Number.isInteger(a.priceIsk) && a.priceIsk > 0).toBe(true);
      expect(Number.isInteger(a.durationMinutes) && a.durationMinutes > 0).toBe(true);
      expect(Number.isInteger(a.maxGuestsPerDay) && a.maxGuestsPerDay > 0).toBe(true);
    }
  });
});
