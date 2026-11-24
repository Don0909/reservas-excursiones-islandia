import { describe, it, expect } from "vitest";
import { activities } from "../data/activities";
import { emptyFilters, filterActivities } from "./filterActivities";

describe("filterActivities", () => {
  it("returns everything when there are no filters", () => {
    expect(filterActivities(activities, emptyFilters)).toHaveLength(activities.length);
  });

  it("filters by category", () => {
    const result = filterActivities(activities, { ...emptyFilters, category: "nature" });
    expect(result).toHaveLength(3);
    expect(result.every((a) => a.category === "nature")).toBe(true);
  });

  it("filters by maximum price", () => {
    const result = filterActivities(activities, { ...emptyFilters, maxPrice: 12000 });
    expect(result.map((a) => a.slug).sort()).toEqual([
      "geothermal-pool-evening",
      "whale-watching-reykjavik",
    ]);
  });

  it("search ignores accents and case", () => {
    const result = filterActivities(activities, { ...emptyFilters, search: "REYKJAVIK" });
    expect(result.map((a) => a.slug)).toEqual(["whale-watching-reykjavik"]);
  });

  it("combines several filters", () => {
    const result = filterActivities(activities, {
      category: "adventure",
      maxPrice: 20000,
      search: "",
    });
    expect(result.map((a) => a.slug)).toEqual(["glacier-hike"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterActivities(activities, { ...emptyFilters, search: "zzz" })).toEqual([]);
  });
});
