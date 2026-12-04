import type { DatabaseSync } from "node:sqlite";
import { addDays, toIsoDate } from "../lib/dates.js";
import {
  seaConditionsFor,
  seaStatus,
  type SeaConditions,
  type SeaStatus,
} from "../lib/seaConditions.js";
import type { ActivityCategory } from "../types.js";

// Resumen para el panel del operador. Solo datos agregados: nunca nombres ni emails.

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

interface ActivityRow {
  id: number;
  slug: string;
  title: string;
  category: ActivityCategory;
  price_isk: number;
  max_guests_per_day: number;
  max_wave_height_m: number | null;
}

interface TotalsRow {
  activity_id: number;
  date: string;
  guests: number;
  bookings: number;
  revenue_isk: number;
}

export function getOperatorOverview(
  db: DatabaseSync,
  from: string,
  days: number,
): OperatorOverview {
  const start = new Date(`${from}T00:00:00Z`);
  const dates = Array.from({ length: days }, (_, i) => toIsoDate(addDays(start, i)));
  const to = dates.at(-1) ?? from;

  const activityRows = db
    .prepare(
      `SELECT id, slug, title, category, price_isk, max_guests_per_day, max_wave_height_m
       FROM activities ORDER BY id`,
    )
    .all() as unknown as ActivityRow[];

  const totalsRows = db
    .prepare(
      `SELECT b.activity_id, b.date,
              SUM(b.guests) AS guests,
              COUNT(*) AS bookings,
              SUM(COALESCE(b.unit_price_isk, a.price_isk) * b.guests) AS revenue_isk
       FROM bookings b
       JOIN activities a ON a.id = b.activity_id
       WHERE b.status = 'confirmed' AND b.date BETWEEN ? AND ?
       GROUP BY b.activity_id, b.date`,
    )
    .all(from, to) as unknown as TotalsRow[];

  const totals = new Map(totalsRows.map((row) => [`${row.activity_id}|${row.date}`, row]));

  return {
    from,
    to,
    activities: activityRows.map((a) => ({
      slug: a.slug,
      title: a.title,
      category: a.category,
      priceIsk: a.price_isk,
      maxGuestsPerDay: a.max_guests_per_day,
      maxWaveHeightM: a.max_wave_height_m,
    })),
    days: dates.map((date) => {
      const sea = seaConditionsFor(date);
      return {
        date,
        sea,
        activities: activityRows.map((a) => {
          const row = totals.get(`${a.id}|${date}`);
          return {
            slug: a.slug,
            guests: Number(row?.guests ?? 0),
            bookings: Number(row?.bookings ?? 0),
            revenueIsk: Number(row?.revenue_isk ?? 0),
            seaStatus:
              a.max_wave_height_m === null ? null : seaStatus(sea.waveHeightM, a.max_wave_height_m),
          };
        }),
      };
    }),
  };
}
