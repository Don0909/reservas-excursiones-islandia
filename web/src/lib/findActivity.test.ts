import { describe, it, expect } from "vitest";
import { findActivityBySlug } from "./findActivity";

describe("findActivityBySlug", () => {
  it("finds an existing activity", () => {
    expect(findActivityBySlug("glacier-hike")?.title).toBe("Glacier Hike");
  });

  it("returns undefined for unknown slugs", () => {
    for (const slug of ["nope", "constructor", "", "GLACIER-HIKE"]) {
      expect(findActivityBySlug(slug)).toBeUndefined();
    }
  });

  it("returns undefined when there is no slug", () => {
    expect(findActivityBySlug(undefined)).toBeUndefined();
  });
});
