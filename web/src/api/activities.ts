import type { Activity } from "../types/activity";
import type { ActivityFilters } from "../lib/filterActivities";
import { filtersToParams } from "../lib/parseFilters";
import { apiRequest } from "./client";

export function fetchActivities(
  filters: ActivityFilters,
  signal?: AbortSignal,
): Promise<Activity[]> {
  const query = filtersToParams(filters).toString();
  return apiRequest<Activity[]>(`/api/activities${query === "" ? "" : `?${query}`}`, { signal });
}

export function fetchActivity(slug: string, signal?: AbortSignal): Promise<Activity> {
  return apiRequest<Activity>(`/api/activities/${encodeURIComponent(slug)}`, { signal });
}
