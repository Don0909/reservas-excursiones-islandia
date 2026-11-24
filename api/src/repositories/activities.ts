import type { DatabaseSync } from "node:sqlite";
import type { Activity, ActivityCategory } from "../types.js";

interface ActivityRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: ActivityCategory;
  price_isk: number;
  duration_minutes: number;
  max_guests_per_day: number;
  image_url: string | null;
  image_credit: string | null;
}

export interface ActivityFilters {
  category?: ActivityCategory;
  maxPrice?: number;
  search?: string;
}

const columns = `id, slug, title, description, category, price_isk,
  duration_minutes, max_guests_per_day, image_url, image_credit`;

function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    priceIsk: row.price_isk,
    durationMinutes: row.duration_minutes,
    maxGuestsPerDay: row.max_guests_per_day,
    imageUrl: row.image_url,
    imageCredit: row.image_credit,
  };
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function listActivities(db: DatabaseSync, filters: ActivityFilters = {}): Activity[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.category !== undefined) {
    conditions.push("category = ?");
    params.push(filters.category);
  }
  if (filters.maxPrice !== undefined) {
    conditions.push("price_isk <= ?");
    params.push(filters.maxPrice);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT ${columns} FROM activities ${where} ORDER BY id`)
    .all(...params) as unknown as ActivityRow[];

  let activities = rows.map(toActivity);

  const term = normalize(filters.search ?? "");
  if (term !== "") {
    activities = activities.filter((a) => normalize(`${a.title} ${a.description}`).includes(term));
  }
  return activities;
}

export function findActivityBySlug(db: DatabaseSync, slug: string): Activity | undefined {
  const row = db.prepare(`SELECT ${columns} FROM activities WHERE slug = ?`).get(slug) as
    ActivityRow | undefined;
  return row === undefined ? undefined : toActivity(row);
}
