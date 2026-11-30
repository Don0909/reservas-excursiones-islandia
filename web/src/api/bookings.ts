import { apiRequest } from "./client";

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

export interface NewBookingRequest {
  activitySlug: string;
  date: string;
  guests: number;
  customerName: string;
  customerEmail: string;
}

export interface CreateBookingVariables extends NewBookingRequest {
  idempotencyKey: string;
}

export interface Availability {
  date: string;
  maxGuests: number;
  booked: number;
  available: number;
}

export interface LookupRequest {
  referenceCode: string;
  customerEmail: string;
}

export function createBooking({
  idempotencyKey,
  ...request
}: CreateBookingVariables): Promise<Booking> {
  return apiRequest<Booking>("/api/bookings", {
    method: "POST",
    body: request,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchAvailability(
  slug: string,
  date: string,
  signal?: AbortSignal,
): Promise<Availability> {
  return apiRequest<Availability>(
    `/api/activities/${encodeURIComponent(slug)}/availability?date=${encodeURIComponent(date)}`,
    { signal },
  );
}

export function lookupBooking(request: LookupRequest): Promise<Booking> {
  return apiRequest<Booking>("/api/bookings/lookup", { method: "POST", body: request });
}
