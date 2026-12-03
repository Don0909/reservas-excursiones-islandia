import { addDays, toIsoDate } from "../lib/dates";
import { hash, seededRandom } from "./random";

// Copia de buildDemoBookings (api/src/db/demoBookings.ts) para la demo en el navegador.
// Reservas ficticias y deterministas: la misma excursión y la misma fecha dan siempre
// las mismas reservas. Los tests de ambos lados comprueban los mismos totales.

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
      const next = seededRandom(hash(`${activity.slug}|${date}`));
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
