import { describe, expect, it } from "vitest";
import { createDemoBackend } from "./demoBackend";

const NOW = new Date("2026-11-24T12:00:00Z");
const KEY = "3f1c2a54-9b7e-4d1a-8c55-0a1b2c3d4e5f";
const OTHER_KEY = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";

const booking = {
  activitySlug: "glacier-hike",
  date: "2026-12-10",
  guests: 2,
  customerName: "Ana",
  customerEmail: "Ana@Example.com",
};

function setup() {
  const backend = createDemoBackend({ now: () => NOW, latencyMs: 0 });

  async function call(path: string, init?: RequestInit) {
    const res = await backend.fetch(path, init);
    const text = await res.text();
    return {
      status: res.status,
      headers: res.headers,
      body: text === "" ? null : JSON.parse(text),
    };
  }

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    call(path, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...headers },
    });

  return { call, post };
}

describe("demo backend: activities", () => {
  it("lists every activity", async () => {
    const { call } = setup();
    const res = await call("/api/activities");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
  });

  it("filters by category, price and text, ignoring accents and case", async () => {
    const { call } = setup();
    expect((await call("/api/activities?category=nature")).body).toHaveLength(3);
    const cheap = await call("/api/activities?maxPrice=12000");
    expect(cheap.body.map((a: { slug: string }) => a.slug)).toEqual([
      "whale-watching-reykjavik",
      "geothermal-pool-evening",
    ]);
    const search = await call("/api/activities?search=REYKJAVIK");
    expect(search.body.map((a: { slug: string }) => a.slug)).toEqual(["whale-watching-reykjavik"]);
  });

  it("rejects invalid query parameters with a 400", async () => {
    const { call } = setup();
    const bad = [
      "category=hacker",
      "category=nature&category=aurora",
      "maxPrice=abc",
      "maxPrice=0",
      "maxPrice=-5",
      "maxPrice=1.5",
      "maxPrice=",
      "maxPrice=99999999999999999999",
      `search=${"a".repeat(101)}`,
    ];
    for (const query of bad) {
      const res = await call(`/api/activities?${query}`);
      expect(res.status, query).toBe(400);
      expect(res.body.error.code, query).toBe("invalid_query");
    }
  });

  it("returns an activity, and a 404 for unknown or malformed slugs", async () => {
    const { call } = setup();
    expect((await call("/api/activities/glacier-hike")).body.title).toBe("Glacier Hike");
    for (const slug of ["nope", "constructor", "GLACIER-HIKE", "%E0%A4%A"]) {
      const res = await call(`/api/activities/${slug}`);
      expect(res.status, slug).toBe(404);
      expect(res.body.error.code, slug).toBe("activity_not_found");
    }
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const { call } = setup();
    const res = await call("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("route_not_found");
  });
});

describe("demo backend: bookings", () => {
  it("creates a booking with a hard-to-guess code and never returns the email", async () => {
    const { post } = setup();
    const res = await post("/api/bookings", booking);
    expect(res.status).toBe(201);
    expect(res.body.referenceCode).toMatch(/^RI-[A-HJKMNP-Z2-9]{10}$/);
    expect(res.body.totalPriceIsk).toBe(39800);
    expect(res.body.status).toBe("confirmed");
    expect(JSON.stringify(res.body)).not.toContain("example.com");
  });

  it("rejects invalid bodies with a 400", async () => {
    const { post } = setup();
    const bad: Record<string, unknown> = {
      "missing slug": { ...booking, activitySlug: undefined },
      "guests as text": { ...booking, guests: "2" },
      "zero guests": { ...booking, guests: 0 },
      "too many guests": { ...booking, guests: 11 },
      "decimal guests": { ...booking, guests: 1.5 },
      "past date": { ...booking, date: "2026-11-23" },
      "impossible date": { ...booking, date: "2026-02-30" },
      "too far away": { ...booking, date: "2028-01-01" },
      "blank name": { ...booking, customerName: "   " },
      "null name": { ...booking, customerName: null },
      "long name": { ...booking, customerName: "a".repeat(101) },
      "bad email": { ...booking, customerEmail: "not-an-email" },
      "extra status": { ...booking, status: "cancelled" },
      "array body": [],
      "null body": null,
    };
    for (const [label, body] of Object.entries(bad)) {
      const res = await post("/api/bookings", body);
      expect(res.status, label).toBe(400);
      expect(res.body.error.code, label).toBe("invalid_body");
    }
  });

  it("accepts today and the last allowed day, and rejects the day after", async () => {
    const { post } = setup();
    expect((await post("/api/bookings", { ...booking, date: "2026-11-24" })).status).toBe(201);
    expect((await post("/api/bookings", { ...booking, date: "2027-11-24" })).status).toBe(201);
    expect((await post("/api/bookings", { ...booking, date: "2027-11-25" })).status).toBe(400);
  });

  it("rejects malformed JSON and unknown activities", async () => {
    const { call, post } = setup();
    const broken = await call("/api/bookings", { method: "POST", body: "{bad json" });
    expect(broken.status).toBe(400);
    expect(broken.body.error.code).toBe("invalid_json");

    const unknown = await post("/api/bookings", { ...booking, activitySlug: "nope" });
    expect(unknown.status).toBe(404);
  });

  it("never sells more spots than the activity allows", async () => {
    const { post, call } = setup();
    const iceCave = { ...booking, activitySlug: "ice-cave-visit", date: "2026-12-15" };

    expect((await post("/api/bookings", { ...iceCave, guests: 10 })).status).toBe(201);
    const tooMany = await post("/api/bookings", { ...iceCave, guests: 7 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe("not_enough_capacity");
    expect((await post("/api/bookings", { ...iceCave, guests: 6 })).status).toBe(201);

    const full = await post("/api/bookings", { ...iceCave, guests: 1 });
    expect(full.status).toBe(409);
    expect(full.body.error.message).toContain("sold out");

    const free = await call("/api/activities/ice-cave-visit/availability?date=2026-12-16");
    expect(free.body.available).toBe(16);
  });

  it("reports availability and validates the date", async () => {
    const { post, call } = setup();
    await post("/api/bookings", { ...booking, activitySlug: "ice-cave-visit", guests: 10 });

    const res = await call("/api/activities/ice-cave-visit/availability?date=2026-12-10");
    expect(res.body).toEqual({ date: "2026-12-10", maxGuests: 16, booked: 10, available: 6 });
    expect((await call("/api/activities/ice-cave-visit/availability?date=2026-02-30")).status).toBe(
      400,
    );
    expect((await call("/api/activities/nope/availability?date=2026-12-10")).status).toBe(404);
  });
});

describe("demo backend: idempotency keys", () => {
  it("returns the original booking when the same request is repeated", async () => {
    const { post, call } = setup();
    const first = await post("/api/bookings", booking, { "Idempotency-Key": KEY });
    const second = await post("/api/bookings", booking, { "Idempotency-Key": KEY });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.headers.get("Idempotent-Replayed")).toBe("true");
    expect(second.body.referenceCode).toBe(first.body.referenceCode);

    const availability = await call("/api/activities/glacier-hike/availability?date=2026-12-10");
    expect(availability.body.booked).toBe(2);
  });

  it("still returns the original booking when the activity became sold out", async () => {
    const { post } = setup();
    const iceCave = { ...booking, activitySlug: "ice-cave-visit", date: "2026-12-15" };
    const first = await post(
      "/api/bookings",
      { ...iceCave, guests: 10 },
      { "Idempotency-Key": KEY },
    );
    await post("/api/bookings", { ...iceCave, guests: 6, customerEmail: "other@example.com" });

    const replay = await post(
      "/api/bookings",
      { ...iceCave, guests: 10 },
      { "Idempotency-Key": KEY },
    );
    expect(replay.status).toBe(200);
    expect(replay.body.referenceCode).toBe(first.body.referenceCode);
  });

  it("rejects the same key with different data, and invalid keys", async () => {
    const { post } = setup();
    await post("/api/bookings", booking, { "Idempotency-Key": KEY });

    const reused = await post(
      "/api/bookings",
      { ...booking, guests: 3 },
      { "Idempotency-Key": KEY },
    );
    expect(reused.status).toBe(422);
    expect(reused.body.error.code).toBe("idempotency_key_reused");

    const second = await post("/api/bookings", booking, { "Idempotency-Key": OTHER_KEY });
    expect(second.status).toBe(201);

    for (const key of ["abc", "key with spaces!!!!!!", "a".repeat(65)]) {
      const res = await post("/api/bookings", booking, { "Idempotency-Key": key });
      expect(res.status, key).toBe(400);
      expect(res.body.error.code, key).toBe("invalid_idempotency_key");
    }
  });
});

describe("demo backend: lookup", () => {
  it("finds a booking by code and email, ignoring case", async () => {
    const { post } = setup();
    const created = await post("/api/bookings", booking);
    const res = await post("/api/bookings/lookup", {
      referenceCode: created.body.referenceCode.toLowerCase(),
      customerEmail: "ANA@example.com",
    });
    expect(res.status).toBe(200);
    expect(res.body.referenceCode).toBe(created.body.referenceCode);
    expect(JSON.stringify(res.body)).not.toContain("example.com");
  });

  it("gives the same answer for a wrong email and a wrong code", async () => {
    const { post } = setup();
    const created = await post("/api/bookings", booking);
    const wrongEmail = await post("/api/bookings/lookup", {
      referenceCode: created.body.referenceCode,
      customerEmail: "other@example.com",
    });
    const wrongCode = await post("/api/bookings/lookup", {
      referenceCode: "RI-AAAAAAAAAA",
      customerEmail: "ana@example.com",
    });
    expect(wrongEmail.status).toBe(404);
    expect(wrongCode.status).toBe(404);
    expect(wrongEmail.body).toEqual(wrongCode.body);
  });

  it("rejects malformed lookups", async () => {
    const { post } = setup();
    for (const body of [{}, { referenceCode: "RI-X" }, { customerEmail: "ana@example.com" }]) {
      expect((await post("/api/bookings/lookup", body)).status).toBe(400);
    }
  });
});

describe("demo backend: operator overview", () => {
  type Day = { date: string; activities: { slug: string; guests: number; seaStatus: unknown }[] };
  const find = (day: Day, slug: string) => day.activities.find((a) => a.slug === slug);

  it("covers 14 days from today and adds up the bookings", async () => {
    const { call, post } = setup();
    await post("/api/bookings", booking);
    await post("/api/bookings", { ...booking, guests: 3 });

    const res = await call("/api/operator/overview");
    expect(res.status).toBe(200);
    expect(res.body.from).toBe("2026-11-24");
    expect(res.body.to).toBe("2026-12-07");
    expect(res.body.days).toHaveLength(14);

    const later = await call("/api/operator/overview?from=2026-12-10&days=1");
    const day = later.body.days[0] as Day;
    expect(find(day, "glacier-hike")).toMatchObject({
      guests: 5,
      bookings: 2,
      revenueIsk: 5 * 19900,
      seaStatus: null,
    });
    expect(["go", "caution", "no-go"]).toContain(find(day, "coastal-rib-speedboat")?.seaStatus);
  });

  it("only fills in demo bookings when asked to, and never exposes names or emails", async () => {
    const empty = createDemoBackend({ now: () => NOW });
    const emptyBody = await (await empty.fetch("/api/operator/overview")).json();
    expect(emptyBody.days[0].activities.every((a: { guests: number }) => a.guests === 0)).toBe(
      true,
    );

    const filled = createDemoBackend({ now: () => NOW, withDemoBookings: true });
    const text = await (await filled.fetch("/api/operator/overview")).text();
    const body = JSON.parse(text);
    expect(body.days[0].activities.some((a: { guests: number }) => a.guests > 0)).toBe(true);
    expect(text).not.toContain("Demo guest");
    expect(text).not.toContain("@example.com");
  });

  it("rejects invalid dates and ranges like the API", async () => {
    const { call } = setup();
    for (const [query, field] of [
      ["days=0", "days"],
      ["days=32", "days"],
      ["days=two", "days"],
      ["from=2027-02-30", "from"],
    ]) {
      const res = await call(`/api/operator/overview?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("invalid_query");
      expect(res.body.error.details[0].field).toBe(field);
    }
  });
});

describe("demo backend: cancellation", () => {
  it("honours cancelled requests", async () => {
    const backend = createDemoBackend({ now: () => NOW, latencyMs: 50 });
    const controller = new AbortController();
    const promise = backend.fetch("/api/activities", { signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("demo backend: guide", () => {
  const put = (call: ReturnType<typeof setup>["call"], code: string, body: unknown) =>
    call(`/api/bookings/${code}/check-in`, {
      method: "PUT",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    });

  it("lists the day's departures and a departure's bookings by name, like the API", async () => {
    const { call, post } = setup();
    const first = await post("/api/bookings", { ...booking, customerName: "Zoe" });
    await post("/api/bookings", { ...booking, customerName: "adam", guests: 1 });

    const day = await call("/api/guide/departures?date=2026-12-10");
    expect(day.status).toBe(200);
    expect(day.body.departures).toEqual([
      expect.objectContaining({ slug: "glacier-hike", guests: 3, bookings: 2, checkedInGuests: 0 }),
    ]);

    const detail = await call("/api/guide/departures/glacier-hike?date=2026-12-10");
    expect(detail.body.bookings.map((b: { customerName: string }) => b.customerName)).toEqual([
      "adam",
      "Zoe",
    ]);
    expect(JSON.stringify(detail.body)).not.toContain("@");

    const checked = await put(call, first.body.referenceCode, { checkedIn: true });
    expect(checked.body.checkedInAt).toBe(NOW.toISOString());
    const after = await call("/api/guide/departures?date=2026-12-10");
    expect(after.body.departures[0]).toMatchObject({ checkedInGuests: 2, checkedInBookings: 1 });
  });

  it("keeps the earliest check-in time and can take a check-in back", async () => {
    const { call, post } = setup();
    const created = await post("/api/bookings", booking);
    const code = created.body.referenceCode;

    await put(call, code, { checkedIn: true, at: "2026-11-24T11:50:00Z" });
    const later = await put(call, code, { checkedIn: true, at: "2026-11-24T11:55:00Z" });
    expect(later.body.checkedInAt).toBe("2026-11-24T11:50:00.000Z");
    const undone = await put(call, code, { checkedIn: false });
    expect(undone.body.checkedInAt).toBeNull();
  });

  it("answers errors like the API", async () => {
    const { call, post } = setup();
    const created = await post("/api/bookings", booking);
    expect((await call("/api/guide/departures?date=2026-02-30")).status).toBe(400);
    expect((await call("/api/guide/departures/glacier-hike?date=2026-12-11")).status).toBe(404);
    expect((await put(call, "RI-NOPE", { checkedIn: true })).status).toBe(404);
    const future = await put(call, created.body.referenceCode, {
      checkedIn: true,
      at: "2026-11-25T00:00:00Z",
    });
    expect(future.status).toBe(400);
    expect(future.body.error.details[0].field).toBe("at");
  });
});
