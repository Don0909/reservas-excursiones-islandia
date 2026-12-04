import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ActivityFilters } from "../lib/filterActivities";
import { fetchActivities, fetchActivity } from "./activities";
import { createBooking, fetchAvailability, lookupBooking } from "./bookings";
import { fetchOperatorOverview, type OverviewRange } from "./operator";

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

export function useAvailability(slug: string, date: string | undefined) {
  return useQuery({
    queryKey: ["availability", slug, date],
    queryFn: ({ signal }) => fetchAvailability(slug, date as string, signal),
    enabled: date !== undefined,
    staleTime: 0,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createBooking,
    networkMode: "always",
    onSettled: (_data, _error, variables) =>
      queryClient.invalidateQueries({ queryKey: ["availability", variables.activitySlug] }),
  });
}

export function useLookupBooking() {
  return useMutation({ mutationFn: lookupBooking, networkMode: "always", gcTime: 0 });
}

export function useOperatorOverview(range: OverviewRange = {}) {
  return useQuery({
    queryKey: ["operator-overview", range],
    queryFn: ({ signal }) => fetchOperatorOverview(range, signal),
    staleTime: 60_000,
  });
}
