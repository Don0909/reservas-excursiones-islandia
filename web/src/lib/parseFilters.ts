import type { ActivityCategory } from "../types/activity";
import { categoryInfo } from "./categories";
import type { ActivityFilters } from "./filterActivities";

const MAX_SEARCH_LENGTH = 100;

function isCategory(value: string | null): value is ActivityCategory {
  return value !== null && Object.keys(categoryInfo).includes(value);
}

export function parseFilters(params: URLSearchParams): ActivityFilters {
  const category = params.get("category");
  const rawPrice = params.get("maxPrice");
  const price = rawPrice !== null && /^\d+$/.test(rawPrice) ? Number(rawPrice) : null;

  return {
    category: isCategory(category) ? category : null,
    maxPrice: price !== null && price > 0 ? price : null,
    search: (params.get("search") ?? "").slice(0, MAX_SEARCH_LENGTH),
  };
}

export function filtersToParams(filters: ActivityFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.category !== null) params.set("category", filters.category);
  if (filters.maxPrice !== null) params.set("maxPrice", String(filters.maxPrice));
  if (filters.search !== "") params.set("search", filters.search);
  return params;
}
