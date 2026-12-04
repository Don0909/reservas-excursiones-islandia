import type { OperatorOverview } from "../types/operator";

export interface OperatorKpis {
  guestsNext7Days: number;
  averageOccupancy: number;
  bookedRevenueIsk: number;
  bookingsAtRisk: number;
  guestsAtRisk: number;
  bookingsOnNoGoDays: number;
}

// Indicadores de la cabecera del panel, calculados en el cliente a partir de los agregados.
export function computeOperatorKpis(overview: OperatorOverview): OperatorKpis {
  const capacity = new Map(overview.activities.map((a) => [a.slug, a.maxGuestsPerDay]));
  let guestsNext7Days = 0;
  let guests = 0;
  let seats = 0;
  let bookedRevenueIsk = 0;
  let bookingsAtRisk = 0;
  let guestsAtRisk = 0;
  let bookingsOnNoGoDays = 0;

  overview.days.forEach((day, index) => {
    for (const row of day.activities) {
      if (index < 7) guestsNext7Days += row.guests;
      guests += row.guests;
      seats += capacity.get(row.slug) ?? 0;
      bookedRevenueIsk += row.revenueIsk;
      if (row.seaStatus === "caution" || row.seaStatus === "no-go") {
        bookingsAtRisk += row.bookings;
        guestsAtRisk += row.guests;
      }
      if (row.seaStatus === "no-go") bookingsOnNoGoDays += row.bookings;
    }
  });

  return {
    guestsNext7Days,
    averageOccupancy: seats === 0 ? 0 : guests / seats,
    bookedRevenueIsk,
    bookingsAtRisk,
    guestsAtRisk,
    bookingsOnNoGoDays,
  };
}

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// "4–17 Dec 2026", o "28 Dec 2026 – 10 Jan 2027" si cambia de año.
export function formatDateRange(from: string, to: string): string {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (start.getUTCFullYear() !== end.getUTCFullYear()) {
    return `${dayMonthYear.format(start)} – ${dayMonthYear.format(end)}`;
  }
  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${start.getUTCDate()}–${dayMonthYear.format(end)}`;
  }
  return `${dayMonth.format(start)} – ${dayMonthYear.format(end)}`;
}

const compactIsk = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCompactIsk(amount: number): string {
  return `${compactIsk.format(amount)} ISK`;
}
