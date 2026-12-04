import { useMemo } from "react";
import { useOperatorOverview } from "../api/queries";
import { KpiTiles } from "../components/operator/KpiTiles";
import { OccupancyHeatmap } from "../components/operator/OccupancyHeatmap";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { buildOccupancyRows } from "../lib/occupancy";
import { computeOperatorKpis, formatDateRange } from "../lib/operatorKpis";

export function OperatorPage() {
  useDocumentTitle("Operator dashboard | Reservas Excursiones Islandia");
  const overview = useOperatorOverview();
  const data = overview.data;
  const kpis = useMemo(() => (data === undefined ? undefined : computeOperatorKpis(data)), [data]);
  const occupancy = useMemo(() => (data === undefined ? [] : buildOccupancyRows(data)), [data]);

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
        <div className="grid gap-6">
          <KpiTiles kpis={kpis} days={data.days.length} />
          <OccupancyHeatmap rows={occupancy} />
        </div>
      )}
    </section>
  );
}
