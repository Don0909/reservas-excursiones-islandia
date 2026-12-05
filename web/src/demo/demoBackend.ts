import { addDays, isRealDate, toIsoDate } from "../lib/dates";
import { EMAIL_PATTERN } from "../lib/validateBooking";
import type { Activity, ActivityCategory } from "../types/activity";
import type { OperatorOverview } from "../types/operator";
import { demoActivities, demoWaveLimits } from "./demoData";
import { buildDemoBookings } from "./demoBookings";
import { seaConditionsFor, seaStatus } from "./seaConditions";

const CATEGORIES: ActivityCategory[] = ["aurora", "nature", "whales", "adventure"];
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

interface FieldIssue {
  field: string;
  message: string;
}

interface BookingInput {
  activitySlug: string;
  date: string;
  guests: number;
  customerName: string;
  customerEmail: string;
}

interface StoredBooking extends BookingInput {
  referenceCode: string;
  activity: Activity;
  status: "confirmed" | "cancelled";
  createdAt: string;
  idempotencyKey?: string;
  checkedInAt?: string | null;
}

export interface DemoBackendOptions {
  now?: () => Date;
  latencyMs?: number;
  activities?: Activity[];
  waveLimits?: Record<string, number>;
  // Rellena los próximos 14 días con reservas ficticias (lo usa la demo publicada).
  withDemoBookings?: boolean;
}

const DEMO_BOOKING_DAYS = 14;
const DEFAULT_OVERVIEW_DAYS = 14;
const MAX_OVERVIEW_DAYS = 31;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function apiError(status: number, code: string, message: string, details?: FieldIssue[]): Response {
  return json(status, { error: { code, message, ...(details ? { details } : {}) } });
}

function validationError(code: string, issues: FieldIssue[]): Response {
  return apiError(400, code, "Some fields are not valid.", issues);
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function unknownKeyIssues(record: Record<string, unknown>, allowed: string[]): FieldIssue[] {
  return Object.keys(record)
    .filter((key) => !allowed.includes(key))
    .map((key) => ({ field: key, message: "Unrecognized key" }));
}

function textField(
  record: Record<string, unknown>,
  name: string,
  min: number,
  max: number,
  issues: FieldIssue[],
): string {
  const value = record[name];
  if (typeof value !== "string") {
    issues.push({ field: name, message: "Expected a string" });
    return "";
  }
  const trimmed = value.trim();
  if (trimmed.length < min) issues.push({ field: name, message: "Too short" });
  if (trimmed.length > max) issues.push({ field: name, message: "Too long" });
  return trimmed;
}

function waitFor(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function newReferenceCode(): string {
  let code = "";
  while (code.length < 10) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (const byte of bytes) {
      // 248 = 31 * 8, so every letter is equally likely
      if (byte < 248 && code.length < 10) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  }
  return `RI-${code}`;
}

function readJsonBody(
  init: RequestInit,
): { ok: true; value: unknown } | { ok: false; response: Response } {
  if (init.body === undefined || init.body === null) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(String(init.body)) };
  } catch {
    return {
      ok: false,
      response: apiError(400, "invalid_json", "The request body could not be read as valid JSON."),
    };
  }
}

export function createDemoBackend(options: DemoBackendOptions = {}) {
  const now = options.now ?? (() => new Date());
  const latencyMs = options.latencyMs ?? 0;
  const activities = options.activities ?? demoActivities;
  const waveLimits = options.waveLimits ?? demoWaveLimits;
  const bookings: StoredBooking[] = [];

  // Reservas ficticias de los próximos días para que el panel del operador tenga datos.
  function addDemoBookings() {
    if (!options.withDemoBookings) return;
    for (const b of buildDemoBookings(activities, now(), DEMO_BOOKING_DAYS)) {
      const activity = activities.find((a) => a.id === b.activityId);
      if (activity === undefined) continue;
      bookings.push({
        activitySlug: activity.slug,
        date: b.date,
        guests: b.guests,
        customerName: b.customerName,
        customerEmail: b.customerEmail,
        referenceCode: b.referenceCode,
        activity,
        status: "confirmed",
        createdAt: now().toISOString(),
      });
    }
  }
  addDemoBookings();

  function bookedGuests(activityId: number, date: string): number {
    return bookings
      .filter((b) => b.activity.id === activityId && b.date === date && b.status === "confirmed")
      .reduce((sum, b) => sum + b.guests, 0);
  }

  function toPublic(b: StoredBooking) {
    return {
      referenceCode: b.referenceCode,
      activitySlug: b.activity.slug,
      activityTitle: b.activity.title,
      date: b.date,
      guests: b.guests,
      customerName: b.customerName,
      status: b.status,
      totalPriceIsk: b.activity.priceIsk * b.guests,
      createdAt: b.createdAt,
    };
  }

  function listActivities(params: URLSearchParams): Response {
    const issues: FieldIssue[] = [];
    for (const key of ["category", "maxPrice", "search"]) {
      if (params.getAll(key).length > 1)
        issues.push({ field: key, message: "Provide it only once" });
    }
    const category = params.get("category");
    const maxPrice = params.get("maxPrice");
    const search = params.get("search");

    if (category !== null && !CATEGORIES.includes(category as ActivityCategory)) {
      issues.push({ field: "category", message: "Invalid option" });
    }
    let maxPriceValue: number | undefined;
    if (maxPrice !== null) {
      maxPriceValue = /^\d+$/.test(maxPrice) ? Number(maxPrice) : NaN;
      if (!(maxPriceValue > 0 && maxPriceValue <= 1_000_000)) {
        issues.push({ field: "maxPrice", message: "Must be a whole number between 1 and 1000000" });
      }
    }
    if (search !== null && search.trim().length > 100) {
      issues.push({ field: "search", message: "Too long" });
    }
    if (issues.length > 0) return validationError("invalid_query", issues);

    const term = normalize(search ?? "");
    const result = activities.filter((a) => {
      if (category !== null && a.category !== category) return false;
      if (maxPriceValue !== undefined && a.priceIsk > maxPriceValue) return false;
      if (term !== "" && !normalize(`${a.title} ${a.description}`).includes(term)) return false;
      return true;
    });
    return json(200, result);
  }

  function availability(slug: string, params: URLSearchParams): Response {
    const date = params.get("date");
    if (date === null || !isRealDate(date)) {
      return validationError("invalid_query", [
        { field: "date", message: "must be a real date in YYYY-MM-DD format" },
      ]);
    }
    const activity = activities.find((a) => a.slug === slug);
    if (activity === undefined) return apiError(404, "activity_not_found", "Activity not found.");
    const booked = bookedGuests(activity.id, date);
    return json(200, {
      date,
      maxGuests: activity.maxGuestsPerDay,
      booked,
      available: Math.max(0, activity.maxGuestsPerDay - booked),
    });
  }

  function parseBooking(raw: unknown): { issues: FieldIssue[]; value?: BookingInput } {
    const record = asRecord(raw);
    if (record === undefined) return { issues: [{ field: "", message: "Expected an object" }] };

    const issues: FieldIssue[] = [];
    issues.push(
      ...unknownKeyIssues(record, [
        "activitySlug",
        "date",
        "guests",
        "customerName",
        "customerEmail",
      ]),
    );
    const activitySlug = textField(record, "activitySlug", 1, 100, issues);
    const customerName = textField(record, "customerName", 1, 100, issues);
    const customerEmail = textField(record, "customerEmail", 1, 254, issues).toLowerCase();
    if (!EMAIL_PATTERN.test(customerEmail)) {
      issues.push({ field: "customerEmail", message: "Invalid email address" });
    }

    const today = toIsoDate(now());
    const lastDay = toIsoDate(addDays(now(), 365));
    const date = record.date;
    if (typeof date !== "string" || !isRealDate(date)) {
      issues.push({ field: "date", message: "must be a real date in YYYY-MM-DD format" });
    } else {
      if (date < today) issues.push({ field: "date", message: "must not be in the past" });
      if (date > lastDay)
        issues.push({ field: "date", message: "must be within the next 365 days" });
    }

    const guests = record.guests;
    if (typeof guests !== "number" || !Number.isInteger(guests) || guests < 1 || guests > 10) {
      issues.push({ field: "guests", message: "Expected a whole number between 1 and 10" });
    }

    if (issues.length > 0) return { issues };
    return {
      issues,
      value: {
        activitySlug,
        date: date as string,
        guests: guests as number,
        customerName,
        customerEmail,
      },
    };
  }

  function createBooking(init: RequestInit): Response {
    const key = new Headers(init.headers).get("Idempotency-Key") ?? undefined;
    if (key !== undefined && !KEY_PATTERN.test(key)) {
      return apiError(400, "invalid_idempotency_key", "The Idempotency-Key header is not valid.", [
        {
          field: "Idempotency-Key",
          message: "must be 16 to 64 characters: letters, digits, hyphens or underscores",
        },
      ]);
    }

    const body = readJsonBody(init);
    if (!body.ok) return body.response;
    const parsed = parseBooking(body.value);
    if (parsed.value === undefined) return validationError("invalid_body", parsed.issues);
    const input = parsed.value;

    if (key !== undefined) {
      const previous = bookings.find((b) => b.idempotencyKey === key);
      if (previous !== undefined) {
        const sameRequest =
          previous.activity.slug === input.activitySlug &&
          previous.date === input.date &&
          previous.guests === input.guests &&
          previous.customerName === input.customerName &&
          previous.customerEmail === input.customerEmail;
        if (!sameRequest) {
          return apiError(
            422,
            "idempotency_key_reused",
            "This Idempotency-Key was already used with different booking data.",
          );
        }
        return json(200, toPublic(previous), { "Idempotent-Replayed": "true" });
      }
    }

    const activity = activities.find((a) => a.slug === input.activitySlug);
    if (activity === undefined) return apiError(404, "activity_not_found", "Activity not found.");

    const available = Math.max(0, activity.maxGuestsPerDay - bookedGuests(activity.id, input.date));
    if (input.guests > available) {
      return apiError(
        409,
        "not_enough_capacity",
        available === 0
          ? "This activity is sold out on the selected date."
          : `Only ${available} spots are left on the selected date.`,
      );
    }

    let referenceCode = newReferenceCode();
    while (bookings.some((b) => b.referenceCode === referenceCode))
      referenceCode = newReferenceCode();

    const stored: StoredBooking = {
      ...input,
      referenceCode,
      activity,
      status: "confirmed",
      createdAt: now().toISOString(),
      idempotencyKey: key,
    };
    bookings.push(stored);
    return json(201, toPublic(stored));
  }

  function lookupBooking(init: RequestInit): Response {
    const body = readJsonBody(init);
    if (!body.ok) return body.response;
    const record = asRecord(body.value);
    if (record === undefined)
      return validationError("invalid_body", [{ field: "", message: "Expected an object" }]);

    const issues = unknownKeyIssues(record, ["referenceCode", "customerEmail"]);
    const code = textField(record, "referenceCode", 1, 30, issues).toUpperCase();
    const email = textField(record, "customerEmail", 1, 254, issues).toLowerCase();
    if (!EMAIL_PATTERN.test(email))
      issues.push({ field: "customerEmail", message: "Invalid email address" });
    if (issues.length > 0) return validationError("invalid_body", issues);

    const found = bookings.find((b) => b.referenceCode === code && b.customerEmail === email);
    if (found === undefined) {
      return apiError(404, "booking_not_found", "No booking matches those details.");
    }
    return json(200, toPublic(found));
  }

  // Igual que GET /api/operator/overview de la API: solo datos agregados.
  function operatorOverview(params: URLSearchParams): Response {
    const issues: FieldIssue[] = [];
    for (const key of ["from", "days"]) {
      if (params.getAll(key).length > 1)
        issues.push({ field: key, message: "Provide it only once" });
    }
    const from = params.get("from") ?? toIsoDate(now());
    if (!isRealDate(from)) {
      issues.push({ field: "from", message: "must be a real date in YYYY-MM-DD format" });
    }
    const rawDays = params.get("days");
    const days =
      rawDays === null ? DEFAULT_OVERVIEW_DAYS : /^\d+$/.test(rawDays) ? Number(rawDays) : NaN;
    if (!(days >= 1 && days <= MAX_OVERVIEW_DAYS)) {
      issues.push({
        field: "days",
        message: `Expected a whole number between 1 and ${MAX_OVERVIEW_DAYS}`,
      });
    }
    if (issues.length > 0) return validationError("invalid_query", issues);

    const start = new Date(`${from}T00:00:00Z`);
    const dates = Array.from({ length: days }, (_, i) => toIsoDate(addDays(start, i)));

    const overview: OperatorOverview = {
      from,
      to: dates.at(-1) ?? from,
      activities: activities.map((a) => ({
        slug: a.slug,
        title: a.title,
        category: a.category,
        priceIsk: a.priceIsk,
        maxGuestsPerDay: a.maxGuestsPerDay,
        maxWaveHeightM: waveLimits[a.slug] ?? null,
      })),
      days: dates.map((date) => {
        const sea = seaConditionsFor(date);
        return {
          date,
          sea,
          activities: activities.map((a) => {
            const confirmed = bookings.filter(
              (b) => b.activity.id === a.id && b.date === date && b.status === "confirmed",
            );
            const limit = waveLimits[a.slug];
            return {
              slug: a.slug,
              guests: confirmed.reduce((sum, b) => sum + b.guests, 0),
              bookings: confirmed.length,
              revenueIsk: confirmed.reduce((sum, b) => sum + b.activity.priceIsk * b.guests, 0),
              seaStatus: limit === undefined ? null : seaStatus(sea.waveHeightM, limit),
            };
          }),
        };
      }),
    };
    return json(200, overview);
  }

  // Igual que las rutas del guía de la API: salidas del día y check-in.
  function guideDate(params: URLSearchParams): { date?: string; issues: FieldIssue[] } {
    const issues: FieldIssue[] = [];
    if (params.getAll("date").length > 1)
      issues.push({ field: "date", message: "Provide it only once" });
    const date = params.get("date") ?? toIsoDate(now());
    if (!isRealDate(date)) {
      issues.push({ field: "date", message: "must be a real date in YYYY-MM-DD format" });
    }
    return issues.length > 0 ? { issues } : { date, issues };
  }

  function departureOf(activity: Activity, date: string, confirmed: StoredBooking[]) {
    const sea = seaConditionsFor(date);
    const limit = waveLimits[activity.slug];
    const onBoard = confirmed.filter((b) => b.checkedInAt);
    return {
      slug: activity.slug,
      title: activity.title,
      category: activity.category,
      maxWaveHeightM: limit ?? null,
      seaStatus: limit === undefined ? null : seaStatus(sea.waveHeightM, limit),
      guests: confirmed.reduce((sum, b) => sum + b.guests, 0),
      bookings: confirmed.length,
      checkedInGuests: onBoard.reduce((sum, b) => sum + b.guests, 0),
      checkedInBookings: onBoard.length,
    };
  }

  function confirmedOn(activity: Activity, date: string): StoredBooking[] {
    return bookings.filter(
      (b) => b.activity.id === activity.id && b.date === date && b.status === "confirmed",
    );
  }

  function guideDepartures(params: URLSearchParams): Response {
    const { date, issues } = guideDate(params);
    if (date === undefined) return validationError("invalid_query", issues);
    return json(200, {
      date,
      sea: seaConditionsFor(date),
      departures: activities
        .map((a) => ({ a, confirmed: confirmedOn(a, date) }))
        .filter(({ confirmed }) => confirmed.length > 0)
        .map(({ a, confirmed }) => departureOf(a, date, confirmed)),
    });
  }

  function guideDeparture(slug: string, params: URLSearchParams): Response {
    const { date, issues } = guideDate(params);
    if (date === undefined) return validationError("invalid_query", issues);
    const activity = activities.find((a) => a.slug === slug);
    const confirmed = activity ? confirmedOn(activity, date) : [];
    if (activity === undefined || confirmed.length === 0) {
      return apiError(404, "departure_not_found", "No bookings for this tour on that date.");
    }
    const byName = [...confirmed].sort(
      (x, y) =>
        x.customerName.toLowerCase().localeCompare(y.customerName.toLowerCase()) ||
        x.referenceCode.localeCompare(y.referenceCode),
    );
    return json(200, {
      date,
      sea: seaConditionsFor(date),
      departure: departureOf(activity, date, confirmed),
      bookings: byName.map((b) => ({
        referenceCode: b.referenceCode,
        customerName: b.customerName,
        guests: b.guests,
        checkedInAt: b.checkedInAt ?? null,
      })),
    });
  }

  function checkIn(rawCode: string, init: RequestInit): Response {
    const body = readJsonBody(init);
    if (!body.ok) return body.response;
    const record = asRecord(body.value);
    if (record === undefined)
      return validationError("invalid_body", [{ field: "", message: "Expected an object" }]);
    const issues = unknownKeyIssues(record, ["checkedIn", "at"]);
    if (typeof record.checkedIn !== "boolean") {
      issues.push({ field: "checkedIn", message: "Expected a boolean" });
    }
    let at = now().toISOString();
    if (record.at !== undefined) {
      const parsed = typeof record.at === "string" ? Date.parse(record.at) : NaN;
      if (Number.isNaN(parsed)) issues.push({ field: "at", message: "Invalid ISO datetime" });
      else if (parsed > now().getTime() + 5 * 60 * 1000)
        issues.push({ field: "at", message: "cannot be in the future" });
      else at = new Date(parsed).toISOString();
    }
    if (issues.length > 0) return validationError("invalid_body", issues);

    const code = rawCode.trim().toUpperCase();
    const found = bookings.find((b) => b.referenceCode === code);
    if (found === undefined) return apiError(404, "booking_not_found", "Booking not found.");
    if (found.status !== "confirmed") {
      return apiError(409, "booking_cancelled", "This booking was cancelled.");
    }
    if (record.checkedIn === false) found.checkedInAt = null;
    else if (!found.checkedInAt || at < found.checkedInAt) found.checkedInAt = at;
    return json(200, {
      referenceCode: found.referenceCode,
      checkedInAt: found.checkedInAt ?? null,
    });
  }

  function handle(method: string, url: URL, init: RequestInit): Response {
    const path = url.pathname;

    if (method === "GET" && path === "/api/health") return json(200, { status: "ok" });
    if (method === "GET" && path === "/api/operator/overview") {
      return operatorOverview(url.searchParams);
    }
    if (method === "GET" && path === "/api/activities") return listActivities(url.searchParams);

    const withSlug = /^\/api\/activities\/([^/]+)(\/availability)?$/.exec(path);
    if (method === "GET" && withSlug !== null) {
      let slug: string;
      try {
        slug = decodeURIComponent(withSlug[1] ?? "");
      } catch {
        return apiError(404, "activity_not_found", "Activity not found.");
      }
      if (withSlug[2] !== undefined) return availability(slug, url.searchParams);
      const activity = activities.find((a) => a.slug === slug);
      return activity === undefined
        ? apiError(404, "activity_not_found", "Activity not found.")
        : json(200, activity);
    }

    if (method === "GET" && path === "/api/guide/departures") {
      return guideDepartures(url.searchParams);
    }
    const guideSlug = /^\/api\/guide\/departures\/([^/]+)$/.exec(path);
    if (method === "GET" && guideSlug !== null) {
      try {
        return guideDeparture(decodeURIComponent(guideSlug[1] ?? ""), url.searchParams);
      } catch {
        return apiError(404, "departure_not_found", "No bookings for this tour on that date.");
      }
    }
    const checkInCode = /^\/api\/bookings\/([^/]+)\/check-in$/.exec(path);
    if (method === "PUT" && checkInCode !== null) {
      try {
        return checkIn(decodeURIComponent(checkInCode[1] ?? ""), init);
      } catch {
        return apiError(404, "booking_not_found", "Booking not found.");
      }
    }

    if (method === "POST" && path === "/api/bookings") return createBooking(init);
    if (method === "POST" && path === "/api/bookings/lookup") return lookupBooking(init);

    return apiError(404, "route_not_found", "Route not found.");
  }

  async function demoFetch(path: string, init: RequestInit = {}): Promise<Response> {
    await waitFor(latencyMs, init.signal);
    return handle(init.method ?? "GET", new URL(path, "http://demo.local"), init);
  }

  return {
    fetch: demoFetch,
    reset() {
      bookings.length = 0;
      addDemoBookings();
    },
  };
}
