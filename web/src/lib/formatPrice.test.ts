import { describe, it, expect } from "vitest";
import { formatPrice } from "./formatPrice";

describe("formatPrice", () => {
  it("formats the price with thousands separators", () => {
    expect(formatPrice(12900)).toBe("12,900 ISK");
  });

  it("rejects invalid prices", () => {
    expect(() => formatPrice(-1)).toThrow(RangeError);
    expect(() => formatPrice(99.5)).toThrow(RangeError);
  });
});
