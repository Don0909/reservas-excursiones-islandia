import { describe, expect, it } from "vitest";
import { validateBooking, type BookingFormValues } from "./validateBooking";

const TODAY = "2026-11-24";
const valid: BookingFormValues = {
  date: "2026-12-10",
  guests: "2",
  customerName: "Ana",
  customerEmail: "ana@example.com",
};

describe("validateBooking", () => {
  it("accepts valid values", () => {
    expect(validateBooking(valid, TODAY)).toEqual({});
  });

  it("accepts today and the last allowed day", () => {
    expect(validateBooking({ ...valid, date: "2026-11-24" }, TODAY)).toEqual({});
    expect(validateBooking({ ...valid, date: "2027-11-24" }, TODAY)).toEqual({});
  });

  it("requires every field", () => {
    const errors = validateBooking(
      { date: "", guests: "", customerName: "  ", customerEmail: "" },
      TODAY,
    );
    expect(Object.keys(errors).sort()).toEqual(["customerEmail", "customerName", "date", "guests"]);
  });

  it("rejects dates that are past, impossible, malformed or too far away", () => {
    for (const date of ["2026-11-23", "2026-02-30", "10/12/2026", "2027-11-25"]) {
      expect(validateBooking({ ...valid, date }, TODAY).date, date).toBeDefined();
    }
  });

  it("rejects invalid numbers of guests", () => {
    for (const guests of ["0", "11", "1.5", "-1", "abc", ""]) {
      expect(validateBooking({ ...valid, guests }, TODAY).guests, guests).toBeDefined();
    }
  });

  it("rejects invalid emails and overlong text", () => {
    for (const customerEmail of ["nope", "a@b", "a b@c.com", `${"a".repeat(250)}@x.com`]) {
      expect(validateBooking({ ...valid, customerEmail }, TODAY).customerEmail).toBeDefined();
    }
    expect(
      validateBooking({ ...valid, customerName: "a".repeat(101) }, TODAY).customerName,
    ).toBeDefined();
  });
});
