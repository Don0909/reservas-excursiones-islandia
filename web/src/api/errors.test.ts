import { describe, expect, it } from "vitest";
import { ApiError } from "./client";
import { describeError } from "./errors";

describe("describeError", () => {
  it("keeps the message of network errors", () => {
    const error = new ApiError(0, "network_error", "Could not reach the server.");
    expect(describeError(error)).toBe("Could not reach the server.");
  });

  it("hides the technical details of server problems", () => {
    const errors = [
      new ApiError(500, "internal_error", "boom"),
      new ApiError(502, "unexpected_response", "x"),
    ];
    for (const error of errors) {
      expect(describeError(error)).not.toContain("boom");
      expect(describeError(error)).toContain("server had a problem");
    }
  });

  it("keeps the API message for client errors", () => {
    const error = new ApiError(400, "invalid_query", "Some fields are not valid.");
    expect(describeError(error)).toBe("Some fields are not valid.");
  });

  it("gives a generic message for unknown errors", () => {
    expect(describeError(new Error("secret internals"))).toBe(
      "Something went wrong. Please try again.",
    );
    expect(describeError("text")).toBe("Something went wrong. Please try again.");
  });
});
