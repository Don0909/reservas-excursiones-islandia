import { useMemo } from "react";
import { useOperatorOverview } from "../api/queries";
import { KpiTiles } from "../components/operator/KpiTiles";
import { OccupancyHeatmap } from "../components/operator/OccupancyHeatmap";
import { SeaAlerts } from "../components/operator/SeaAlerts";
import { SeaConditions } from "../components/operator/SeaConditions";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { buildOccupancyRows } from "../lib/occupancy";
import { computeOperatorKpis, formatDateRange } from "../lib/operatorKpis";
import { buildBoatTourStatuses, buildSeaAlerts } from "../lib/sea";
import { pageTitle } from "../lib/siteName";

export function OperatorPage() {
  useDocumentTitle(pageTitle("Operator dashboard"));
  const overview = useOperatorOverview();
  const data = overview.data;
  const kpis = useMemo(() => (data === undefined ? undefined : computeOperatorKpis(data)), [data]);
  const occupancy = useMemo(() => (data === undefined ? [] : buildOccupancyRows(data)), [data]);
  const sea = useMemo(
    () =>
      data === undefined
        ? undefined
        : {
            points: data.days.map((d) => ({ date: d.date, waveHeightM: d.sea.waveHeightM })),
            tours: buildBoatTourStatuses(data),
            alerts: buildSeaAlerts(data),
          },
    [data],
  );

  return (
    <section aria-labelledby="operator-title">
      <h2 id="operator-title" className="text-2xl font-bold">
        Operator dashboard
      </h2>
      {data !== undefined && (
        <p className="mt-1 mb-6 text-sm text-muted">
          Next {data.days.length} days · {formatDateRange(data.from, data.to)} · Demo bookings and
          simulated sea conditions
        </p>
      )}

      {overview.isPending && <LoadingMessage text="Loading the dashboard…" />}
      {overview.isError && (
        <ErrorMessage error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {kpis !== undefined && data !== undefined && (
        <div className="grid grid-cols-1 gap-6">
          <KpiTiles kpis={kpis} days={data.days.length} />
          {sea !== undefined && <SeaAlerts alerts={sea.alerts} />}
          <OccupancyHeatmap rows={occupancy} />
          {sea !== undefined && <SeaConditions points={sea.points} tours={sea.tours} />}
        </div>
      )}
    </section>
  );
}
