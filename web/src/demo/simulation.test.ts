import { describe, expect, it } from "vitest";
import { demoActivities } from "./demoData";
import { buildDemoBookings } from "./demoBookings";
import { seaConditionsFor, seaStatus } from "./seaConditions";

// Los mismos valores de referencia están en los tests de la API (seaConditions.test.ts y
// demoBookings.test.ts): si uno de los dos lados cambia, falla el test de ese lado.

describe("demo simulation matches the API", () => {
  it("gives the same sea conditions on the reference dates", () => {
    expect(seaConditionsFor("2027-01-04")).toEqual({ waveHeightM: 3, windSpeedMs: 12 });
    expect(seaConditionsFor("2027-01-10")).toEqual({ waveHeightM: 2.8, windSpeedMs: 12.7 });
    expect(seaConditionsFor("2027-07-01")).toEqual({ waveHeightM: 0.2, windSpeedMs: 3.4 });
  });

  it("gives the same demo bookings for the reference range", () => {
    const bookings = buildDemoBookings(demoActivities, new Date("2027-01-04T00:00:00Z"), 14);
    expect(bookings).toHaveLength(785);
    expect(bookings.reduce((sum, b) => sum + b.guests, 0)).toBe(2493);
    expect(bookings[0]).toEqual({
      referenceCode: "DEMO-1-2027-01-04-1",
      activityId: 1,
      date: "2027-01-04",
      guests: 4,
      customerName: "Demo guest 1",
      customerEmail: "demo-1-2027-01-04-1@example.com",
      unitPriceIsk: 12900,
    });
  });

  it("uses the same go, caution and no-go rule", () => {
    expect(seaStatus(1.6, 2)).toBe("go");
    expect(seaStatus(2, 2)).toBe("caution");
    expect(seaStatus(2.1, 2)).toBe("no-go");
  });
});
