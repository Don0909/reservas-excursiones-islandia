import type { DatabaseSync } from "node:sqlite";
import {
  seaConditionsFor,
  seaStatus,
  type SeaConditions,
  type SeaStatus,
} from "../lib/seaConditions.js";
import type { ActivityCategory } from "../types.js";
import { withTransaction } from "../db/transaction.js";

// Lo que necesita el guía en el muelle: las salidas del día y, en cada una, a quién embarcar.
// A diferencia del panel del operador, la lista de una salida incluye nombres (nunca emails),
// porque el guía tiene que reconocer a cada persona.

export interface GuideDeparture {
  slug: string;
  title: string;
  category: ActivityCategory;
  maxWaveHeightM: number | null;
  seaStatus: SeaStatus | null;
  guests: number;
  bookings: number;
  checkedInGuests: number;
  checkedInBookings: number;
}

export interface GuideDay {
  date: string;
  sea: SeaConditions;
  departures: GuideDeparture[];
}

export interface GuestBooking {
  referenceCode: string;
  customerName: string;
  guests: number;
  checkedInAt: string | null;
}

export interface DepartureDetail {
  date: string;
  sea: SeaConditions;
  departure: GuideDeparture;
  bookings: GuestBooking[];
}

interface DepartureRow {
  slug: string;
  title: string;
  category: ActivityCategory;
  max_wave_height_m: number | null;
  guests: number;
  bookings: number;
  checked_in_guests: number;
  checked_in_bookings: number;
}

const departureSelect = `
  SELECT a.slug, a.title, a.category, a.max_wave_height_m,
         SUM(b.guests) AS guests,
         COUNT(*) AS bookings,
         COALESCE(SUM(CASE WHEN b.checked_in_at IS NOT NULL THEN b.guests END), 0)
           AS checked_in_guests,
         SUM(CASE WHEN b.checked_in_at IS NOT NULL THEN 1 ELSE 0 END) AS checked_in_bookings
  FROM bookings b
  JOIN activities a ON a.id = b.activity_id
  WHERE b.date = ? AND b.status = 'confirmed'`;

function toDeparture(row: DepartureRow, sea: SeaConditions): GuideDeparture {
  return {
    slug: row.slug,
    title: row.title,
    category: row.category,
    maxWaveHeightM: row.max_wave_height_m,
    seaStatus:
      row.max_wave_height_m === null ? null : seaStatus(sea.waveHeightM, row.max_wave_height_m),
    guests: Number(row.guests),
    bookings: Number(row.bookings),
    checkedInGuests: Number(row.checked_in_guests),
    checkedInBookings: Number(row.checked_in_bookings),
  };
}

/** Every tour with confirmed bookings on `date`, with how many guests are already on board. */
export function listDepartures(db: DatabaseSync, date: string): GuideDay {
  const sea = seaConditionsFor(date);
  const rows = db
    .prepare(`${departureSelect} GROUP BY a.id ORDER BY a.id`)
    .all(date) as unknown as DepartureRow[];
  return { date, sea, departures: rows.map((row) => toDeparture(row, sea)) };
}

/** One tour on one day: its totals and the bookings to check in, by name. */
export function getDeparture(
  db: DatabaseSync,
  slug: string,
  date: string,
): DepartureDetail | undefined {
  const sea = seaConditionsFor(date);
  const row = db
    .prepare(`${departureSelect} AND a.slug = ? GROUP BY a.id`)
    .get(date, slug) as unknown as DepartureRow | undefined;
  if (row === undefined) return undefined;
  const bookings = db
    .prepare(
      `SELECT b.reference_code, b.customer_name, b.guests, b.checked_in_at
       FROM bookings b JOIN activities a ON a.id = b.activity_id
       WHERE b.date = ? AND a.slug = ? AND b.status = 'confirmed'
       ORDER BY b.customer_name COLLATE NOCASE, b.reference_code`,
    )
    .all(date, slug) as unknown as {
    reference_code: string;
    customer_name: string;
    guests: number;
    checked_in_at: string | null;
  }[];
  return {
    date,
    sea,
    departure: toDeparture(row, sea),
    bookings: bookings.map((b) => ({
      referenceCode: b.reference_code,
      customerName: b.customer_name,
      guests: Number(b.guests),
      checkedInAt: b.checked_in_at,
    })),
  };
}

export type CheckInResult =
  | { status: "ok"; referenceCode: string; checkedInAt: string | null }
  | { status: "booking_not_found" }
  | { status: "booking_cancelled" };

/**
 * Marks a booking as on board, or takes the mark back. Sending the same change twice changes
 * nothing, so the app can retry freely after a dropped connection. A booking checked in twice
 * keeps the earlier time: the guide's phone may sync a check-in made offline after a newer one.
 */
export function setCheckIn(
  db: DatabaseSync,
  referenceCode: string,
  change: { checkedIn: boolean; at: string },
): CheckInResult {
  return withTransaction(db, () => {
    const row = db
      .prepare("SELECT status, checked_in_at FROM bookings WHERE reference_code = ?")
      .get(referenceCode) as unknown as
      { status: string; checked_in_at: string | null } | undefined;
    if (row === undefined) return { status: "booking_not_found" };
    if (row.status !== "confirmed") return { status: "booking_cancelled" };

    let checkedInAt: string | null;
    if (!change.checkedIn) checkedInAt = null;
    else if (row.checked_in_at !== null && row.checked_in_at <= change.at)
      checkedInAt = row.checked_in_at;
    else checkedInAt = change.at;

    db.prepare("UPDATE bookings SET checked_in_at = ? WHERE reference_code = ?").run(
      checkedInAt,
      referenceCode,
    );
    return { status: "ok", referenceCode, checkedInAt };
  });
}
