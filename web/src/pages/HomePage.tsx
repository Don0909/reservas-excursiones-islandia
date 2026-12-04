import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { useActivities } from "../api/queries";
import { ActivityFilterBar } from "../components/ActivityFilterBar";
import { ActivityList } from "../components/ActivityList";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import type { ActivityFilters } from "../lib/filterActivities";
import { filtersToParams, parseFilters } from "../lib/parseFilters";
import { pageTitle } from "../lib/siteName";

export function HomePage() {
  useDocumentTitle(pageTitle());
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const debouncedFilters = useDebouncedValue(filters, 300);
  const { data, isPending, isFetching, error, refetch } = useActivities(debouncedFilters);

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
      {data === undefined ? (
        isPending ? (
          <LoadingMessage text="Loading activities…" />
        ) : (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        )
      ) : (
        <>
          <p className="mb-4 text-sm text-muted" aria-live="polite">
            Showing {data.length} {data.length === 1 ? "activity" : "activities"}
            {isFetching ? " · updating…" : ""}
          </p>
          <ActivityList activities={data} />
        </>
      )}
    </>
  );
}
