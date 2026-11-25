import { randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { withTransaction } from "../db/transaction.js";

export interface NewBooking {
  activitySlug: string;
  date: string;
  guests: number;
  customerName: string;
  customerEmail: string;
}

export interface Booking {
  referenceCode: string;
  activitySlug: string;
  activityTitle: string;
  date: string;
  guests: number;
  customerName: string;
  status: "confirmed" | "cancelled";
  totalPriceIsk: number;
  createdAt: string;
}

export type CreateBookingResult =
  | { status: "created"; booking: Booking }
  | { status: "activity_not_found" }
  | { status: "not_enough_capacity"; available: number };

export interface Availability {
  date: string;
  maxGuests: number;
  booked: number;
  available: number;
}

interface BookingRow {
  reference_code: string;
  activity_slug: string;
  activity_title: string;
  date: string;
  guests: number;
  customer_name: string;
  status: "confirmed" | "cancelled";
  total_price_isk: number;
  created_at: string;
}

const bookingSelect = `
  SELECT b.reference_code, a.slug AS activity_slug, a.title AS activity_title,
         b.date, b.guests, b.customer_name, b.status,
         a.price_isk * b.guests AS total_price_isk, b.created_at
  FROM bookings b
  JOIN activities a ON a.id = b.activity_id`;

function toBooking(row: BookingRow): Booking {
  return {
    referenceCode: row.reference_code,
    activitySlug: row.activity_slug,
    activityTitle: row.activity_title,
    date: row.date,
    guests: row.guests,
    customerName: row.customer_name,
    status: row.status,
    totalPriceIsk: row.total_price_isk,
    createdAt: row.created_at,
  };
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateReferenceCode(): string {
  let code = "";
  for (let i = 0; i < 10; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `RI-${code}`;
}

function newUniqueCode(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateReferenceCode();
    const taken = db.prepare("SELECT 1 AS taken FROM bookings WHERE reference_code = ?").get(code);
    if (taken === undefined) return code;
  }
  throw new Error("Could not generate a unique reference code");
}

function countBooked(db: DatabaseSync, activityId: number, date: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(guests), 0) AS booked
       FROM bookings
       WHERE activity_id = ? AND date = ? AND status = 'confirmed'`,
    )
    .get(activityId, date) as unknown as { booked: number };
  return Number(row.booked);
}

export function getAvailability(
  db: DatabaseSync,
  slug: string,
  date: string,
): Availability | undefined {
  const activity = db
    .prepare("SELECT id, max_guests_per_day FROM activities WHERE slug = ?")
    .get(slug) as unknown as { id: number; max_guests_per_day: number } | undefined;
  if (activity === undefined) return undefined;

  const booked = countBooked(db, activity.id, date);
  return {
    date,
    maxGuests: activity.max_guests_per_day,
    booked,
    available: Math.max(0, activity.max_guests_per_day - booked),
  };
}

export function createBooking(db: DatabaseSync, input: NewBooking): CreateBookingResult {
  return withTransaction(db, (): CreateBookingResult => {
    const activity = db
      .prepare("SELECT id, max_guests_per_day FROM activities WHERE slug = ?")
      .get(input.activitySlug) as unknown as { id: number; max_guests_per_day: number } | undefined;
    if (activity === undefined) return { status: "activity_not_found" };

    const booked = countBooked(db, activity.id, input.date);
    const available = Math.max(0, activity.max_guests_per_day - booked);
    if (input.guests > available) return { status: "not_enough_capacity", available };

    const code = newUniqueCode(db);
    db.prepare(
      `INSERT INTO bookings
        (reference_code, activity_id, date, guests, customer_name, customer_email)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(code, activity.id, input.date, input.guests, input.customerName, input.customerEmail);

    const row = db.prepare(`${bookingSelect} WHERE b.reference_code = ?`).get(code) as unknown as
      BookingRow | undefined;
    if (row === undefined) throw new Error("The booking was not found after being created");
    return { status: "created", booking: toBooking(row) };
  });
}

export function findBooking(
  db: DatabaseSync,
  referenceCode: string,
  customerEmail: string,
): Booking | undefined {
  const row = db
    .prepare(`${bookingSelect} WHERE b.reference_code = ? AND b.customer_email = ?`)
    .get(referenceCode, customerEmail) as unknown as BookingRow | undefined;
  return row === undefined ? undefined : toBooking(row);
}
