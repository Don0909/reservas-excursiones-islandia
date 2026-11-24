import { activities } from "../data/activities";
import type { Activity } from "../types/activity";

export function findActivityBySlug(slug: string | undefined): Activity | undefined {
  if (slug === undefined) return undefined;
  return activities.find((activity) => activity.slug === slug);
}
