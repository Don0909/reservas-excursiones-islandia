import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { ActivityFilterBar } from "../components/ActivityFilterBar";
import { ActivityList } from "../components/ActivityList";
import { activities } from "../data/activities";
import { filterActivities, type ActivityFilters } from "../lib/filterActivities";
import { filtersToParams, parseFilters } from "../lib/parseFilters";

export function HomePage() {
  const [params, setParams] = useSearchParams();
  useDocumentTitle("Reservas Excursiones Islandia");
  const filters = useMemo(() => parseFilters(params), [params]);
  const visible = useMemo(() => filterActivities(activities, filters), [filters]);

  function updateFilters(changes: Partial<ActivityFilters>) {
    setParams(filtersToParams({ ...filters, ...changes }), { replace: true });
  }

  return (
    <>
      <ActivityFilterBar
        filters={filters}
        onChange={updateFilters}
        onClear={() => setParams(new URLSearchParams(), { replace: true })}
      />
      <p className="mb-4 text-sm text-slate-400" aria-live="polite">
        Showing {visible.length} of {activities.length} activities
      </p>
      <ActivityList activities={visible} />
    </>
  );
}
