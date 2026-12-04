import type { OperatorOverview, SeaStatus } from "../types/operator";

export interface BoatTourStatus {
  slug: string;
  title: string;
  maxWaveHeightM: number;
  days: { date: string; status: SeaStatus; guests: number; bookings: number }[];
}

export interface SeaAlert {
  date: string;
  status: Exclude<SeaStatus, "go">;
  waveHeightM: number;
  slug: string;
  title: string;
  guests: number;
  bookings: number;
}

// Excursiones en barco (las que tienen límite de oleaje) con su estado de cada día.
export function buildBoatTourStatuses(overview: OperatorOverview): BoatTourStatus[] {
  return overview.activities.flatMap((activity) => {
    const limit = activity.maxWaveHeightM;
    if (limit === null) return [];
    return [
      {
        slug: activity.slug,
        title: activity.title,
        maxWaveHeightM: limit,
        days: overview.days.map((day) => {
          const row = day.activities.find((r) => r.slug === activity.slug);
          return {
            date: day.date,
            status: row?.seaStatus ?? "go",
            guests: row?.guests ?? 0,
            bookings: row?.bookings ?? 0,
          };
        }),
      },
    ];
  });
}

// Salidas con reservas en días de caution o no-go: no-go primero dentro de cada día.
export function buildSeaAlerts(overview: OperatorOverview): SeaAlert[] {
  const waves = new Map(overview.days.map((day) => [day.date, day.sea.waveHeightM]));
  const alerts: SeaAlert[] = [];
  for (const tour of buildBoatTourStatuses(overview)) {
    for (const day of tour.days) {
      if (day.status === "go" || day.bookings === 0) continue;
      alerts.push({
        date: day.date,
        status: day.status,
        waveHeightM: waves.get(day.date) ?? 0,
        slug: tour.slug,
        title: tour.title,
        guests: day.guests,
        bookings: day.bookings,
      });
    }
  }
  return alerts.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(b.status === "no-go") - Number(a.status === "no-go") ||
      a.title.localeCompare(b.title),
  );
}

export const statusLabel: Record<SeaStatus, string> = {
  go: "Go",
  caution: "Caution",
  "no-go": "No-go",
};

export const statusSymbol: Record<SeaStatus, string> = {
  go: "●",
  caution: "▲",
  "no-go": "✕",
};

// Clases completas para Tailwind. El color va en el símbolo y el borde (3:1); el texto, en fg.
export const statusColorClass: Record<SeaStatus, { symbol: string; border: string }> = {
  go: { symbol: "text-viz-go", border: "border-viz-go" },
  caution: { symbol: "text-viz-caution", border: "border-viz-caution" },
  "no-go": { symbol: "text-viz-nogo", border: "border-viz-nogo" },
};
