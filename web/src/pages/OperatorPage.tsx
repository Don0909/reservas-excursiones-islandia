import { useMemo } from "react";
import { useOperatorOverview } from "../api/queries";
import { KpiTiles } from "../components/operator/KpiTiles";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { computeOperatorKpis, formatDateRange } from "../lib/operatorKpis";

export function OperatorPage() {
  useDocumentTitle("Operator dashboard | Reservas Excursiones Islandia");
  const overview = useOperatorOverview();
  const kpis = useMemo(
    () => (overview.data === undefined ? undefined : computeOperatorKpis(overview.data)),
    [overview.data],
  );

  return (
    <section aria-labelledby="operator-title">
      <h2 id="operator-title" className="text-2xl font-bold">
        Operator dashboard
      </h2>
      {overview.data !== undefined && (
        <p className="mt-1 mb-6 text-sm text-muted">
          Next {overview.data.days.length} days ·{" "}
          {formatDateRange(overview.data.from, overview.data.to)} · Demo bookings and simulated sea
          conditions
        </p>
      )}

      {overview.isPending && <LoadingMessage text="Loading the dashboard…" />}
      {overview.isError && (
        <ErrorMessage error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {kpis !== undefined && overview.data !== undefined && (
        <KpiTiles kpis={kpis} days={overview.data.days.length} />
      )}
    </section>
  );
}
