import { Link, useLocation } from "react-router";
import type { Activity } from "../types/activity";
import { categoryInfo } from "../lib/categories";
import { formatDuration } from "../lib/formatDuration";
import { formatPrice } from "../lib/formatPrice";
import { CategoryBadge } from "./CategoryBadge";

interface ActivityCardProps {
  activity: Activity;
}

export function ActivityCard({ activity }: ActivityCardProps) {
  const category = categoryInfo[activity.category];
  const location = useLocation();

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition hover:border-ink focus-within:border-ink">
      <div
        className="flex aspect-[16/10] items-center justify-center bg-surface-2 text-5xl"
        aria-hidden="true"
      >
        {category.emoji}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <CategoryBadge category={activity.category} />
        <h2 className="font-display text-lg font-semibold">
          <Link
            to={`/activities/${activity.slug}`}
            state={{ search: location.search }}
            className="after:absolute after:inset-0"
          >
            {activity.title}
          </Link>
        </h2>
        <p className="flex-1 text-sm text-fg">{activity.description}</p>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="font-mono text-muted">{formatDuration(activity.durationMinutes)}</span>
          <span className="font-mono text-base font-semibold text-ink">
            {formatPrice(activity.priceIsk)}
          </span>
        </div>
      </div>
    </article>
  );
}
