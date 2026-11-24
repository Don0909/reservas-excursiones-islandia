import { describe, it, expect } from "vitest";
import { emptyFilters } from "./filterActivities";
import { filtersToParams, parseFilters } from "./parseFilters";

describe("parseFilters", () => {
  it("returns empty filters when there are no params", () => {
    expect(parseFilters(new URLSearchParams())).toEqual(emptyFilters);
  });

  it("reads valid values", () => {
    const params = new URLSearchParams("category=nature&maxPrice=15000&search=glacier");
    expect(parseFilters(params)).toEqual({
      category: "nature",
      maxPrice: 15000,
      search: "glacier",
    });
  });

  it("ignores unknown categories", () => {
    for (const value of ["unknown", "constructor", "toString"]) {
      expect(parseFilters(new URLSearchParams({ category: value })).category).toBeNull();
    }
  });

  it("ignores invalid prices", () => {
    for (const value of ["abc", "-5", "0", "1.5", ""]) {
      expect(parseFilters(new URLSearchParams({ maxPrice: value })).maxPrice).toBeNull();
    }
  });

  it("truncates very long searches", () => {
    const params = new URLSearchParams({ search: "a".repeat(500) });
    expect(parseFilters(params).search).toHaveLength(100);
  });

  it("round-trips filters through the URL", () => {
    const filters = { category: "nature" as const, maxPrice: 15000, search: "ice cave" };
    expect(parseFilters(filtersToParams(filters))).toEqual(filters);
  });
});
