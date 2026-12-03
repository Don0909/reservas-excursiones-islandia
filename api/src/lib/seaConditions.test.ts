import { describe, expect, it } from "vitest";
import { addDays, toIsoDate } from "./dates.js";
import { seaConditionsFor, seaStatus } from "./seaConditions.js";

function month(start: string, days = 30): string[] {
  const from = new Date(`${start}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => toIsoDate(addDays(from, i)));
}

function average(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

describe("seaConditionsFor", () => {
  it("gives the same conditions for the same date", () => {
    expect(seaConditionsFor("2027-01-10")).toEqual(seaConditionsFor("2027-01-10"));
  });

  it("stays within realistic limits and uses one decimal", () => {
    for (const date of month("2027-01-01", 365)) {
      const { waveHeightM, windSpeedMs } = seaConditionsFor(date);
      expect(waveHeightM).toBeGreaterThanOrEqual(0.2);
      expect(waveHeightM).toBeLessThanOrEqual(6);
      expect(windSpeedMs).toBeGreaterThanOrEqual(0);
      expect(Math.round(waveHeightM * 10) / 10).toBe(waveHeightM);
      expect(Math.round(windSpeedMs * 10) / 10).toBe(windSpeedMs);
    }
  });

  it("is rougher in winter than in summer", () => {
    const winter = average(month("2027-01-01").map((d) => seaConditionsFor(d).waveHeightM));
    const summer = average(month("2027-07-01").map((d) => seaConditionsFor(d).waveHeightM));
    expect(winter).toBeGreaterThan(summer + 0.5);
  });

  it("changes from day to day without big jumps", () => {
    const waves = month("2027-01-01").map((d) => seaConditionsFor(d).waveHeightM);
    expect(new Set(waves).size).toBeGreaterThan(10);
    for (let i = 1; i < waves.length; i++) {
      expect(Math.abs(waves[i]! - waves[i - 1]!)).toBeLessThan(2.5);
    }
  });

  // Mismos valores que en web/src/demo/simulation.test.ts: la demo debe dar lo mismo.
  it("keeps the reference values shared with the web demo", () => {
    expect(seaConditionsFor("2027-01-04")).toEqual({ waveHeightM: 3, windSpeedMs: 12 });
    expect(seaConditionsFor("2027-01-10")).toEqual({ waveHeightM: 2.8, windSpeedMs: 12.7 });
    expect(seaConditionsFor("2027-07-01")).toEqual({ waveHeightM: 0.2, windSpeedMs: 3.4 });
  });

  it("rejects a date that does not exist", () => {
    expect(() => seaConditionsFor("2027-02-30")).toThrow();
  });
});

describe("seaStatus", () => {
  it("marks go, caution and no-go around the limit", () => {
    expect(seaStatus(1.6, 2)).toBe("go");
    expect(seaStatus(1.7, 2)).toBe("caution");
    expect(seaStatus(2, 2)).toBe("caution");
    expect(seaStatus(2.1, 2)).toBe("no-go");
  });
});
