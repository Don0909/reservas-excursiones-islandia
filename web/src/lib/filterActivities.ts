import type { ActivityCategory } from "../types/activity";

export interface ActivityFilters {
  category: ActivityCategory | null;
  maxPrice: number | null;
  search: string;
}

export const emptyFilters: ActivityFilters = { category: null, maxPrice: null, search: "" };
