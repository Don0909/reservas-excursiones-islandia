import type { Activity, ActivityCategory } from "../types/activity";

export interface ActivityFilters {
  category: ActivityCategory | null;
  maxPrice: number | null;
  search: string;
}

export const emptyFilters: ActivityFilters = { category: null, maxPrice: null, search: "" };

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function filterActivities(activities: Activity[], filters: ActivityFilters): Activity[] {
  const term = normalize(filters.search);

  return activities.filter((activity) => {
    if (filters.category !== null && activity.category !== filters.category) return false;
    if (filters.maxPrice !== null && activity.priceIsk > filters.maxPrice) return false;
    if (term !== "") {
      const text = normalize(`${activity.title} ${activity.description}`);
      if (!text.includes(term)) return false;
    }
    return true;
  });
}
