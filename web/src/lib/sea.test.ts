import { describe, expect, it } from "vitest";
import type { OperatorDay, OperatorOverview, SeaStatus } from "../types/operator";
import { buildBoatTourStatuses, buildSeaAlerts } from "./sea";

function day(
  date: string,
  waveHeightM: number,
  rib: [SeaStatus, number, number],
  whales: [SeaStatus, number, number],
): OperatorDay {
  return {
    date,
    sea: { waveHeightM, windSpeedMs: 8 },
    activities: [
      { slug: "glacier-hike", guests: 4, bookings: 2, revenueIsk: 1, seaStatus: null },
      { slug: "rib", seaStatus: rib[0], guests: rib[1], bookings: rib[2], revenueIsk: 1 },
      {
        slug: "whales",
        seaStatus: whales[0],
        guests: whales[1],
        bookings: whales[2],
        revenueIsk: 1,
      },
    ],
  };
}

const activity = (slug: string, title: string, maxWaveHeightM: number | null) => ({
  slug,
  title,
  category: "adventure" as const,
  priceIsk: 1,
  maxGuestsPerDay: 20,
  maxWaveHeightM,
});

const overview: OperatorOverview = {
  from: "2026-12-11",
  to: "2026-12-12",
  activities: [
    activity("glacier-hike", "Glacier Hike", null),
    activity("whales", "Whale Watching", 3),
    activity("rib", "RIB Tour", 2),
  ],
  days: [
    day("2026-12-11", 1.9, ["caution", 12, 3], ["go", 20, 5]),
    day("2026-12-12", 3.4, ["no-go", 0, 0], ["no-go", 18, 4]),
  ],
};

describe("buildBoatTourStatuses", () => {
  it("keeps only the tours with a wave limit, with their status per day", () => {
    const tours = buildBoatTourStatuses(overview);
    expect(tours.map((t) => t.slug)).toEqual(["whales", "rib"]);
    expect(tours[1]).toMatchObject({
      maxWaveHeightM: 2,
      days: [
        { date: "2026-12-11", status: "caution", guests: 12, bookings: 3 },
        { date: "2026-12-12", status: "no-go", guests: 0, bookings: 0 },
      ],
    });
  });
});

describe("buildSeaAlerts", () => {
  it("lists booked departures on caution or no-go days, by date", () => {
    expect(buildSeaAlerts(overview)).toEqual([
      {
        date: "2026-12-11",
        status: "caution",
        waveHeightM: 1.9,
        slug: "rib",
        title: "RIB Tour",
        guests: 12,
        bookings: 3,
      },
      {
        date: "2026-12-12",
        status: "no-go",
        waveHeightM: 3.4,
        slug: "whales",
        title: "Whale Watching",
        guests: 18,
        bookings: 4,
      },
    ]);
  });
});
