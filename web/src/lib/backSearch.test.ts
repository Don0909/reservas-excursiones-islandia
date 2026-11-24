import { describe, it, expect } from "vitest";
import { getBackSearch } from "./backSearch";

describe("getBackSearch", () => {
  it("returns an empty string when there is no usable state", () => {
    for (const state of [null, undefined, "text", 42]) {
      expect(getBackSearch(state)).toBe("");
    }
  });

  it("ignores a search that is not a string", () => {
    expect(getBackSearch({ search: 123 })).toBe("");
  });

  it("ignores a search that does not start with a question mark or is too long", () => {
    expect(getBackSearch({ search: "category=nature" })).toBe("");
    expect(getBackSearch({ search: "?" + "a".repeat(400) })).toBe("");
  });

  it("returns a valid search", () => {
    expect(getBackSearch({ search: "?category=nature" })).toBe("?category=nature");
  });
});
