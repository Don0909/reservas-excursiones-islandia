import { describe, expect, it } from "vitest";
import { validateLookup } from "./validateLookup";

describe("validateLookup", () => {
  it("accepts valid values", () => {
    expect(validateLookup({ referenceCode: "ri-abc", customerEmail: "ana@example.com" })).toEqual(
      {},
    );
  });

  it("requires both fields", () => {
    const errors = validateLookup({ referenceCode: "  ", customerEmail: "" });
    expect(Object.keys(errors).sort()).toEqual(["customerEmail", "referenceCode"]);
  });

  it("rejects overlong codes and malformed emails", () => {
    expect(
      validateLookup({ referenceCode: "a".repeat(31), customerEmail: "ana@example.com" })
        .referenceCode,
    ).toBeDefined();
    for (const customerEmail of ["nope", "a@b", "a b@c.com"]) {
      expect(validateLookup({ referenceCode: "RI-X", customerEmail }).customerEmail).toBeDefined();
    }
  });
});
