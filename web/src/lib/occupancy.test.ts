import { describe, expect, it } from "vitest";
import type { OperatorOverview } from "../types/operator";
import { buildOccupancyRows, dayLabel, occupancyLevel } from "./occupancy";

describe("occupancyLevel", () => {
  it.each([
    [0, 1],
    [0.19, 1],
    [0.2, 2],
    [0.5, 3],
    [0.79, 4],
    [0.8, 5],
    [1, 5],
    [1.4, 5],
  ])("puts %d in level %d", (ratio, level) => {
    expect(occupancyLevel(ratio)).toBe(level);
  });
});

describe("buildOccupancyRows", () => {
  it("gives every activity a cell per day, with zero when nobody booked", () => {
    const overview: OperatorOverview = {
      from: "2027-01-04",
      to: "2027-01-05",
      activities: [
        {
          slug: "glacier-hike",
          title: "Glacier Hike",
          category: "adventure",
          priceIsk: 1,
          maxGuestsPerDay: 10,
          maxWaveHeightM: null,
        },
      ],
      days: [
        {
          date: "2027-01-04",
          sea: { waveHeightM: 1, windSpeedMs: 4 },
          activities: [
            { slug: "glacier-hike", guests: 9, bookings: 3, revenueIsk: 9, seaStatus: null },
          ],
        },
        { date: "2027-01-05", sea: { waveHeightM: 1, windSpeedMs: 4 }, activities: [] },
      ],
    };

    expect(buildOccupancyRows(overview)).toEqual([
      {
        slug: "glacier-hike",
        title: "Glacier Hike",
        cells: [
          { date: "2027-01-04", guests: 9, capacity: 10, ratio: 0.9, level: 5 },
          { date: "2027-01-05", guests: 0, capacity: 10, ratio: 0, level: 1 },
        ],
      },
    ]);
  });
});

describe("dayLabel", () => {
  it("splits the weekday from the day and month", () => {
    expect(dayLabel("2026-12-12")).toEqual({ weekday: "Sat", day: "12 Dec" });
  });
});
