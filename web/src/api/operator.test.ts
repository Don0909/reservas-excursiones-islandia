import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOperatorOverview, overviewPath } from "./operator";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("overviewPath", () => {
  it("leaves the query out when no range is given", () => {
    expect(overviewPath()).toBe("/api/operator/overview");
  });

  it("adds from and days when given", () => {
    expect(overviewPath({ from: "2027-01-04", days: 7 })).toBe(
      "/api/operator/overview?from=2027-01-04&days=7",
    );
  });
});

describe("fetchOperatorOverview", () => {
  it("requests the overview and returns the parsed body", async () => {
    const body = { from: "2027-01-04", to: "2027-01-10", activities: [], days: [] };
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(body)));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchOperatorOverview({ days: 7 })).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith("/api/operator/overview?days=7", expect.anything());
  });
});
