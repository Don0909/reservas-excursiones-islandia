import type { OperatorOverview } from "../types/operator";

export type OccupancyLevel = 1 | 2 | 3 | 4 | 5;

export interface OccupancyCell {
  date: string;
  guests: number;
  capacity: number;
  ratio: number;
  level: OccupancyLevel;
}

export interface OccupancyRow {
  slug: string;
  title: string;
  cells: OccupancyCell[];
}

// Cinco escalones de 20 puntos: <20 %, 20-39 %, 40-59 %, 60-79 % y 80 % o más.
export function occupancyLevel(ratio: number): OccupancyLevel {
  const step = Math.floor(Math.max(0, ratio) * 5) + 1;
  return Math.min(5, step) as OccupancyLevel;
}

export const occupancyLegend: { level: OccupancyLevel; label: string }[] = [
  { level: 1, label: "Under 20%" },
  { level: 2, label: "20–39%" },
  { level: 3, label: "40–59%" },
  { level: 4, label: "60–79%" },
  { level: 5, label: "80% or more" },
];

export function buildOccupancyRows(overview: OperatorOverview): OccupancyRow[] {
  return overview.activities.map((activity) => ({
    slug: activity.slug,
    title: activity.title,
    cells: overview.days.map((day) => {
      const guests = day.activities.find((row) => row.slug === activity.slug)?.guests ?? 0;
      const capacity = activity.maxGuestsPerDay;
      const ratio = capacity === 0 ? 0 : guests / capacity;
      return { date: day.date, guests, capacity, ratio, level: occupancyLevel(ratio) };
    }),
  }));
}

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function dayLabel(date: string): { weekday: string; day: string } {
  const value = new Date(`${date}T00:00:00Z`);
  return { weekday: weekday.format(value), day: dayMonth.format(value) };
}
