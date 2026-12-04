import type { OperatorOverview } from "../types/operator";
import { apiRequest } from "./client";

export interface OverviewRange {
  from?: string;
  days?: number;
}

export function overviewPath({ from, days }: OverviewRange = {}): string {
  const params = new URLSearchParams();
  if (from !== undefined) params.set("from", from);
  if (days !== undefined) params.set("days", String(days));
  const query = params.toString();
  return `/api/operator/overview${query === "" ? "" : `?${query}`}`;
}

export function fetchOperatorOverview(
  range: OverviewRange = {},
  signal?: AbortSignal,
): Promise<OperatorOverview> {
  return apiRequest<OperatorOverview>(overviewPath(range), { signal });
}
