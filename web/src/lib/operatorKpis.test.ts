import { describe, expect, it } from "vitest";
import type { OperatorOverview } from "../types/operator";
import { computeOperatorKpis, formatCompactIsk, formatDateRange } from "./operatorKpis";

function overview(days: number): OperatorOverview {
  return {
    from: "2027-01-04",
    to: "2027-01-17",
    activities: [
      {
        slug: "glacier-hike",
        title: "Glacier Hike",
        category: "adventure",
        priceIsk: 10000,
        maxGuestsPerDay: 10,
        maxWaveHeightM: null,
      },
      {
        slug: "coastal-rib-speedboat",
        title: "Coastal RIB Speedboat Tour",
        category: "adventure",
        priceIsk: 20000,
        maxGuestsPerDay: 20,
        maxWaveHeightM: 2,
      },
    ],
    days: Array.from({ length: days }, (_, i) => ({
      date: `2027-01-${String(4 + i).padStart(2, "0")}`,
      sea: { waveHeightM: 1, windSpeedMs: 5 },
      activities: [
        { slug: "glacier-hike", guests: 5, bookings: 2, revenueIsk: 50000, seaStatus: null },
        {
          slug: "coastal-rib-speedboat",
          guests: 10,
          bookings: 3,
          revenueIsk: 200000,
          seaStatus: i === 0 ? "no-go" : i === 1 ? "caution" : "go",
        },
      ],
    })),
  };
}

describe("computeOperatorKpis", () => {
  it("adds up the first 7 days, the whole range and the boat trips at risk", () => {
    expect(computeOperatorKpis(overview(14))).toEqual({
      guestsNext7Days: 7 * 15,
      averageOccupancy: 15 / 30,
      bookedRevenueIsk: 14 * 250000,
      bookingsAtRisk: 6,
      guestsAtRisk: 20,
      bookingsOnNoGoDays: 3,
    });
  });

  it("returns zeros for an empty range instead of dividing by zero", () => {
    expect(computeOperatorKpis(overview(0))).toMatchObject({
      guestsNext7Days: 0,
      averageOccupancy: 0,
      bookedRevenueIsk: 0,
      bookingsAtRisk: 0,
    });
  });
});

describe("formatDateRange", () => {
  it("shortens a range inside one month", () => {
    expect(formatDateRange("2026-12-04", "2026-12-17")).toBe("4–17 Dec 2026");
  });

  it("shows both months when the month changes", () => {
    expect(formatDateRange("2026-11-24", "2026-12-07")).toBe("24 Nov – 7 Dec 2026");
  });

  it("shows both years when the year changes", () => {
    expect(formatDateRange("2026-12-28", "2027-01-10")).toBe("28 Dec 2026 – 10 Jan 2027");
  });
});

describe("formatCompactIsk", () => {
  it("uses short millions and thousands", () => {
    expect(formatCompactIsk(18_412_000)).toBe("18.4M ISK");
    expect(formatCompactIsk(950_000)).toBe("950K ISK");
  });
});
