import type { ActivityCategory } from "./activity";
import type { SeaConditions, SeaStatus } from "./operator";

// Formas de las rutas del guía: GET /api/guide/departures, GET /api/guide/departures/:slug
// y PUT /api/bookings/:code/check-in.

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

export interface CheckInChange {
  checkedIn: boolean;
  /** When the guide tapped, as an ISO time; the server uses its own time without it. */
  at?: string;
}

export interface CheckInResult {
  referenceCode: string;
  checkedInAt: string | null;
}
