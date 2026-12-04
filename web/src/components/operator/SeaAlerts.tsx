import { useId, useState } from "react";
import { dayLabel } from "../../lib/occupancy";
import type { SeaAlert } from "../../lib/sea";
import { SeaStatusChip } from "./SeaStatusChip";

const VISIBLE = 5;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function alertText(alert: SeaAlert): { when: string; what: string } {
  const label = dayLabel(alert.date);
  const people = `${plural(alert.guests, "guest")} in ${plural(alert.bookings, "booking")}`;
  return {
    when: `${label.weekday} ${label.day} · ${alert.waveHeightM.toFixed(1)} m waves forecast`,
    what:
      alert.status === "no-go"
        ? `${alert.title}: ${people} to contact`
        : `${alert.title}: ${people} to keep informed`,
  };
}

export function SeaAlerts({ alerts }: { alerts: SeaAlert[] }) {
  const titleId = useId();
  const [showAll, setShowAll] = useState(false);
  const noGo = alerts.filter((a) => a.status === "no-go").length;
  const visible = showAll ? alerts : alerts.slice(0, VISIBLE);

  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-line bg-surface p-5">
      <h3 id={titleId} className="text-lg font-semibold">
        Alerts
      </h3>
      {alerts.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No booked boat trip is at risk from the sea.</p>
      ) : (
        <>
          <p className="mt-1 mb-3 text-sm text-muted">
            {plural(alerts.length, "departure")} at risk · {noGo} no-go
          </p>
          <ul className="grid gap-2">
            {visible.map((alert) => {
              const text = alertText(alert);
              return (
                <li
                  key={`${alert.date}-${alert.slug}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-canvas px-3 py-2 text-sm"
                >
                  <SeaStatusChip status={alert.status} />
                  <span className="text-muted">{text.when}</span>
                  <span className="text-fg">{text.what}</span>
                </li>
              );
            })}
          </ul>
          {alerts.length > VISIBLE && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((value) => !value)}
              className="mt-3 text-sm font-medium text-link hover:underline"
            >
              {showAll ? "Show fewer" : `Show all ${alerts.length} alerts`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
