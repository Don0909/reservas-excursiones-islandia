import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ActivityFilters } from "../lib/filterActivities";
import { fetchActivities, fetchActivity } from "./activities";

export function useActivities(filters: ActivityFilters) {
  return useQuery({
    queryKey: ["activities", filters],
    queryFn: ({ signal }) => fetchActivities(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useActivity(slug: string | undefined) {
  return useQuery({
    queryKey: ["activity", slug],
    queryFn: ({ signal }) => fetchActivity(slug as string, signal),
    enabled: slug !== undefined,
  });
}
