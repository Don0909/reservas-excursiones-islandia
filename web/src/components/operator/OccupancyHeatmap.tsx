import { useId, useState } from "react";
import {
  dayLabel,
  occupancyLegend,
  type OccupancyLevel,
  type OccupancyRow,
} from "../../lib/occupancy";

// Clases completas para que Tailwind las encuentre. Texto ink en 1-3 y canvas en 4-5 (4.5:1).
const levelClass: Record<OccupancyLevel, string> = {
  1: "bg-viz-seq-1 text-ink",
  2: "bg-viz-seq-2 text-ink",
  3: "bg-viz-seq-3 text-ink",
  4: "bg-viz-seq-4 text-canvas",
  5: "bg-viz-seq-5 text-canvas",
};

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

export function OccupancyHeatmap({ rows }: { rows: OccupancyRow[] }) {
  const [asTable, setAsTable] = useState(false);
  const titleId = useId();
  const dates = rows[0]?.cells.map((cell) => cell.date) ?? [];

  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-line bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={titleId} className="text-lg font-semibold">
            Occupancy
          </h3>
          <p className="text-sm text-muted">Share of daily seats booked, per tour and day</p>
        </div>
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => setAsTable((value) => !value)}
          className="rounded-lg border border-field-line px-3 py-1.5 text-sm text-ink hover:bg-surface-2 aria-pressed:border-ink aria-pressed:bg-surface-2 aria-pressed:font-medium"
        >
          Show as table
        </button>
      </div>

      {!asTable && (
        <ul aria-label="Occupancy legend" className="mb-3 flex flex-wrap gap-3 text-xs text-muted">
          {occupancyLegend.map((item) => (
            <li key={item.level} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`inline-block h-3 w-5 rounded-sm border border-line ${levelClass[item.level]}`}
              />
              {item.label}
            </li>
          ))}
        </ul>
      )}

      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={asTable ? "Occupancy table, scrollable" : "Occupancy heatmap, scrollable"}
      >
        <table className="w-full border-separate border-spacing-0.5 text-xs">
          <caption className="sr-only">
            {asTable
              ? "Guests booked out of daily seats, per tour and day"
              : "Percentage of daily seats booked, per tour and day"}
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 bg-surface pr-3 text-left font-medium text-muted"
              >
                Tour
              </th>
              {dates.map((date) => {
                const label = dayLabel(date);
                return (
                  <th
                    key={date}
                    scope="col"
                    className="px-1 pb-1 text-center font-medium text-muted"
                  >
                    <span className="block">{label.weekday}</span>{" "}
                    <span className="block whitespace-nowrap">{label.day}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.slug}>
                <th
                  scope="row"
                  className="sticky left-0 bg-surface py-1 pr-3 text-left font-medium whitespace-nowrap text-fg"
                >
                  {row.title}
                </th>
                {row.cells.map((cell) =>
                  asTable ? (
                    <td
                      key={cell.date}
                      className="px-1 py-1.5 text-center whitespace-nowrap text-fg"
                    >
                      {cell.guests} / {cell.capacity}
                    </td>
                  ) : (
                    <td
                      key={cell.date}
                      className={`min-w-11 rounded px-1 py-1.5 text-center font-medium tabular-nums ${levelClass[cell.level]}`}
                    >
                      {percent.format(cell.ratio)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
