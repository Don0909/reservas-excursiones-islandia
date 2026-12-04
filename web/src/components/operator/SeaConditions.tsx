import { useId } from "react";
import { dayLabel } from "../../lib/occupancy";
import type { BoatTourStatus } from "../../lib/sea";
import { SeaStatusChip } from "./SeaStatusChip";
import { WaveChart, type WavePoint } from "./WaveChart";

export function SeaConditions({ points, tours }: { points: WavePoint[]; tours: BoatTourStatus[] }) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-line bg-surface p-5">
      <h3 id={titleId} className="text-lg font-semibold">
        Sea conditions
      </h3>
      <p className="mb-4 text-sm text-muted">
        Simulated daily wave height and whether each boat tour can sail. Caution means waves above
        80% of the tour&apos;s limit.
      </p>

      <WaveChart points={points} tours={tours} />

      <div
        className="mt-4 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Boat departures by day, scrollable"
      >
        <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-1 text-xs">
          <caption className="sr-only">
            Wave height and sailing status per boat tour and day
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 bg-surface pr-3 text-left font-medium text-muted"
              >
                Day
              </th>
              {points.map((p) => {
                const label = dayLabel(p.date);
                return (
                  <th key={p.date} scope="col" className="px-1 text-center font-medium text-muted">
                    <span className="block">{label.weekday}</span>{" "}
                    <span className="block whitespace-nowrap">{label.day}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th
                scope="row"
                className="sticky left-0 bg-surface pr-3 text-left font-medium text-fg"
              >
                Waves
              </th>
              {points.map((p) => (
                <td key={p.date} className="text-center whitespace-nowrap text-fg tabular-nums">
                  {p.waveHeightM.toFixed(1)} m
                </td>
              ))}
            </tr>
            {tours.map((tour) => (
              <tr key={tour.slug}>
                <th
                  scope="row"
                  className="sticky left-0 min-w-40 bg-surface pr-3 text-left font-medium text-fg"
                >
                  {tour.title}
                  <span className="block font-normal text-muted">
                    Limit {tour.maxWaveHeightM.toFixed(1)} m
                  </span>
                </th>
                {tour.days.map((d) => (
                  <td key={d.date} className="text-center">
                    <SeaStatusChip status={d.status} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
