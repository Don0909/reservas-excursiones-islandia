import { Link, useLocation } from "react-router";
import type { Activity } from "../types/activity";
import { categoryInfo } from "../lib/categories";
import { formatDuration } from "../lib/formatDuration";
import { formatPrice } from "../lib/formatPrice";

interface ActivityCardProps {
  activity: Activity;
}

export function ActivityCard({ activity }: ActivityCardProps) {
  const category = categoryInfo[activity.category];
  const location = useLocation();

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 transition hover:border-emerald-500 focus-within:border-emerald-500">
      <div
        className="flex h-40 items-center justify-center bg-slate-800 text-5xl"
        aria-hidden="true"
      >
        {category.emoji}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-semibold tracking-wide text-emerald-400 uppercase">
          {category.label}
        </p>
        <h2 className="text-lg font-semibold">
          <Link
            to={`/activities/${activity.slug}`}
            state={{ search: location.search }}
            className="after:absolute after:inset-0"
          >
            {activity.title}
          </Link>
        </h2>
        <p className="flex-1 text-sm text-slate-300">{activity.description}</p>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-slate-400">{formatDuration(activity.durationMinutes)}</span>
          <span className="font-semibold">{formatPrice(activity.priceIsk)}</span>
        </div>
      </div>
    </article>
  );
}
