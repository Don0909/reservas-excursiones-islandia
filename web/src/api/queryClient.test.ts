import { describe, expect, it } from "vitest";
import { ApiError } from "./client";
import { queryClient } from "./queryClient";

type RetryFn = (failureCount: number, error: Error) => boolean;

const defaults = queryClient.getDefaultOptions();
const retry = defaults.queries?.retry as RetryFn;

describe("queryClient defaults", () => {
  it("tries requests even when the browser believes it is offline", () => {
    expect(defaults.queries?.networkMode).toBe("always");
    expect(defaults.mutations?.networkMode).toBe("always");
  });

  it("does not retry client errors", () => {
    for (const status of [400, 404, 422]) {
      expect(retry(0, new ApiError(status, "x", "x")), String(status)).toBe(false);
    }
  });

  it("retries network and server errors twice at most", () => {
    const network = new ApiError(0, "network_error", "x");
    const server = new ApiError(500, "internal_error", "x");
    expect(retry(0, network)).toBe(true);
    expect(retry(1, server)).toBe(true);
    expect(retry(2, network)).toBe(false);
  });
});
