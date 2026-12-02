import { categoryInfo } from "../lib/categories";
import type { ActivityCategory } from "../types/activity";

export function CategoryBadge({ category }: { category: ActivityCategory }) {
  const info = categoryInfo[category];
  return (
    <span
      className={`inline-block w-fit rounded-md px-2 py-0.5 font-mono text-xs font-medium tracking-wide uppercase ${info.textClass} ${info.tintClass}`}
    >
      {info.label}
    </span>
  );
}
