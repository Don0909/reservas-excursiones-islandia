import { createDemoBackend } from "@web/demo/demoBackend";
import type { CheckInChange, CheckInResult, DepartureDetail, GuideDay } from "@web/types/guide";

/**
 * The app talks to the bookings API. With EXPO_PUBLIC_API_URL set it uses that server; without
 * it, the same in-browser demo backend as the public web demo, filled with fictional bookings,
 * so the app works from a link or in Expo Go with nothing to deploy.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const demo = API_URL ? null : createDemoBackend({ latencyMs: 250, withDemoBookings: true });

/** A demo switch that makes every request fail as if the phone had no signal. */
let noSignal = false;
export function setSimulatedNoSignal(value: boolean) {
  noSignal = value;
}
export function isSimulatedNoSignal() {
  return noSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/** Status 0: the request never got an answer (no signal, server down). Worth retrying. */
export const isNetworkError = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    if (noSignal) throw new TypeError("Network request failed");
    response = demo ? await demo.fetch(path, init) : await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError(0, "network_error", "No signal. Check-ins are kept on the phone.");
  }
  const body = (await response.json().catch(() => null)) as {
    error?: { code: string; message: string };
  } | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? "unexpected_response",
      body?.error?.message ?? "Something went wrong.",
    );
  }
  return body as T;
}

export const fetchDay = (date: string) =>
  request<GuideDay>(`/api/guide/departures?date=${encodeURIComponent(date)}`);

export const fetchDeparture = (slug: string, date: string) =>
  request<DepartureDetail>(
    `/api/guide/departures/${encodeURIComponent(slug)}?date=${encodeURIComponent(date)}`,
  );

export const sendCheckIn = (referenceCode: string, change: CheckInChange) =>
  request<CheckInResult>(`/api/bookings/${encodeURIComponent(referenceCode)}/check-in`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
  });
