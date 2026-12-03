import type { DatabaseSync } from "node:sqlite";
import { addDays, toIsoDate } from "../lib/dates.js";
import { withTransaction } from "./transaction.js";

// Reservas ficticias para que el panel del operador tenga datos. Son deterministas:
// la misma excursión y la misma fecha dan siempre las mismas reservas.

export interface DemoActivity {
  id: number;
  slug: string;
  priceIsk: number;
  maxGuestsPerDay: number;
}

export interface DemoBooking {
  referenceCode: string;
  activityId: number;
  date: string;
  guests: number;
  customerName: string;
  customerEmail: string;
  unitPriceIsk: number;
}

const MAX_GROUP = 6;

// FNV-1a: convierte un texto en una semilla de 32 bits.
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32: generador pseudoaleatorio pequeño y repetible.
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 5 || day === 6;
}

export function buildDemoBookings(
  activities: DemoActivity[],
  from: Date,
  days: number,
): DemoBooking[] {
  const bookings: DemoBooking[] = [];
  for (let offset = 0; offset < days; offset++) {
    const date = toIsoDate(addDays(from, offset));
    for (const activity of activities) {
      const next = random(hash(`${activity.slug}|${date}`));
      const share = Math.min(1, 0.3 + next() * 0.55 + (isWeekend(date) ? 0.15 : 0));
      let remaining = Math.round(activity.maxGuestsPerDay * share);
      let n = 1;
      while (remaining > 0) {
        const guests = Math.min(remaining, 1 + Math.floor(next() * MAX_GROUP));
        const referenceCode = `DEMO-${activity.id}-${date}-${n}`;
        bookings.push({
          referenceCode,
          activityId: activity.id,
          date,
          guests,
          customerName: `Demo guest ${n}`,
          customerEmail: `${referenceCode.toLowerCase()}@example.com`,
          unitPriceIsk: activity.priceIsk,
        });
        remaining -= guests;
        n++;
      }
    }
  }
  return bookings;
}

export function seedDemoBookings(db: DatabaseSync, from: Date, days: number): number {
  const activities = db
    .prepare(
      `SELECT id, slug, price_isk AS priceIsk, max_guests_per_day AS maxGuestsPerDay
       FROM activities ORDER BY id`,
    )
    .all() as unknown as DemoActivity[];

  const insert = db.prepare(
    `INSERT OR IGNORE INTO bookings
      (reference_code, activity_id, date, guests, customer_name, customer_email, unit_price_isk)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );

  // Si un día ya tiene reservas (reales o de una siembra anterior), no se toca: así nunca
  // se supera el aforo y repetir la siembra no duplica nada.
  const hasBookings = db.prepare(
    "SELECT 1 AS found FROM bookings WHERE activity_id = ? AND date = ? LIMIT 1",
  );

  return withTransaction(db, () => {
    const busy = new Set<string>();
    for (const a of activities) {
      for (let offset = 0; offset < days; offset++) {
        const date = toIsoDate(addDays(from, offset));
        if (hasBookings.get(a.id, date) !== undefined) busy.add(`${a.id}|${date}`);
      }
    }

    let inserted = 0;
    for (const b of buildDemoBookings(activities, from, days)) {
      if (busy.has(`${b.activityId}|${b.date}`)) continue;
      const result = insert.run(
        b.referenceCode,
        b.activityId,
        b.date,
        b.guests,
        b.customerName,
        b.customerEmail,
        b.unitPriceIsk,
      );
      inserted += Number(result.changes);
    }
    return inserted;
  });
}
