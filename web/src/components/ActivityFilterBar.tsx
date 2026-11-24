import type { ActivityCategory } from "../types/activity";
import { categoryInfo } from "../lib/categories";
import type { ActivityFilters } from "../lib/filterActivities";
import { formatPrice } from "../lib/formatPrice";

const PRICE_OPTIONS = [10000, 15000, 20000, 25000];

interface ActivityFilterBarProps {
  filters: ActivityFilters;
  onChange: (changes: Partial<ActivityFilters>) => void;
  onClear: () => void;
}

const fieldClass =
  "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100";

export function ActivityFilterBar({ filters, onChange, onClear }: ActivityFilterBarProps) {
  const priceOptions =
    filters.maxPrice !== null && !PRICE_OPTIONS.includes(filters.maxPrice)
      ? [...PRICE_OPTIONS, filters.maxPrice].sort((a, b) => a - b)
      : PRICE_OPTIONS;

  return (
    <div role="search" className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label htmlFor="search" className="mb-1 block text-xs text-slate-400">
          Search
        </label>
        <input
          id="search"
          type="search"
          maxLength={100}
          className={fieldClass}
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="category" className="mb-1 block text-xs text-slate-400">
          Category
        </label>
        <select
          id="category"
          className={fieldClass}
          value={filters.category ?? ""}
          onChange={(e) =>
            onChange({
              category: e.target.value === "" ? null : (e.target.value as ActivityCategory),
            })
          }
        >
          <option value="">All categories</option>
          {Object.entries(categoryInfo).map(([key, info]) => (
            <option key={key} value={key}>
              {info.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="maxPrice" className="mb-1 block text-xs text-slate-400">
          Maximum price
        </label>
        <select
          id="maxPrice"
          className={fieldClass}
          value={filters.maxPrice === null ? "" : String(filters.maxPrice)}
          onChange={(e) =>
            onChange({ maxPrice: e.target.value === "" ? null : Number(e.target.value) })
          }
        >
          <option value="">Any price</option>
          {priceOptions.map((price) => (
            <option key={price} value={price}>
              Up to {formatPrice(price)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end">
        <button
          type="button"
          onClick={onClear}
          className="w-full rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
        >
          Clear filters
        </button>
      </div>
    </div>
  );
}
