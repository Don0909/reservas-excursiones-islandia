import { formatCompactIsk, type OperatorKpis } from "../../lib/operatorKpis";

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });
const count = new Intl.NumberFormat("en-US");

interface Tile {
  label: string;
  value: string;
  hint: string;
  risk?: boolean;
}

export function KpiTiles({ kpis, days }: { kpis: OperatorKpis; days: number }) {
  const tiles: Tile[] = [
    {
      label: "Guests next 7 days",
      value: count.format(kpis.guestsNext7Days),
      hint: "Confirmed bookings only",
    },
    {
      label: "Average occupancy",
      value: percent.format(kpis.averageOccupancy),
      hint: `Booked seats over ${days} days`,
    },
    {
      label: "Booked revenue",
      value: formatCompactIsk(kpis.bookedRevenueIsk),
      hint: `Next ${days} days`,
    },
    {
      label: "Bookings at risk from the sea",
      value: count.format(kpis.bookingsAtRisk),
      hint:
        kpis.bookingsAtRisk === 0
          ? "All boat trips can sail"
          : `${count.format(kpis.guestsAtRisk)} guests · ${count.format(kpis.bookingsOnNoGoDays)} on no-go days`,
      risk: kpis.bookingsAtRisk > 0,
    },
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-2xl border border-line bg-surface p-5">
          <dt className="text-sm text-muted">{tile.label}</dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink">{tile.value}</dd>
          <dd className="mt-1 flex items-center gap-1 text-xs text-muted">
            {tile.risk === true && (
              <span aria-hidden="true" className="text-viz-caution">
                ▲
              </span>
            )}
            {tile.hint}
          </dd>
        </div>
      ))}
    </dl>
  );
}
