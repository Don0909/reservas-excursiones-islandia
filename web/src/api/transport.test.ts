import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("transport", () => {
  it("uses the in-browser demo backend in demo mode, without touching the network", async () => {
    vi.stubEnv("MODE", "demo");
    const fetchMock = vi.fn(() => Promise.reject(new Error("the network must not be used")));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/api/health")).resolves.toEqual({ status: "ok" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the real network otherwise", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ status: "real" }))),
    );
    await expect(apiRequest("/api/health")).resolves.toEqual({ status: "real" });
  });
});
