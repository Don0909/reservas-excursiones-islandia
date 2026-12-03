import type { ActivityCategory } from "./activity";

// Forma de GET /api/operator/overview. Solo datos agregados.

export type SeaStatus = "go" | "caution" | "no-go";

export interface SeaConditions {
  waveHeightM: number;
  windSpeedMs: number;
}

export interface OperatorActivity {
  slug: string;
  title: string;
  category: ActivityCategory;
  priceIsk: number;
  maxGuestsPerDay: number;
  maxWaveHeightM: number | null;
}

export interface OperatorDayActivity {
  slug: string;
  guests: number;
  bookings: number;
  revenueIsk: number;
  seaStatus: SeaStatus | null;
}

export interface OperatorDay {
  date: string;
  sea: SeaConditions;
  activities: OperatorDayActivity[];
}

export interface OperatorOverview {
  from: string;
  to: string;
  activities: OperatorActivity[];
  days: OperatorDay[];
}
