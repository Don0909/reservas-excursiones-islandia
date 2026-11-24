import { describe, it, expect } from "vitest";
import { formatDuration } from "./formatDuration";

describe("formatDuration", () => {
  it("muestra solo minutos si dura menos de una hora", () => {
    expect(formatDuration(45)).toBe("45 min");
  });

  it("muestra solo horas si son exactas", () => {
    expect(formatDuration(120)).toBe("2 h");
  });

  it("muestra horas y minutos", () => {
    expect(formatDuration(150)).toBe("2 h 30 min");
  });

  it("rechaza valores no válidos", () => {
    expect(() => formatDuration(0)).toThrow(RangeError);
    expect(() => formatDuration(-10)).toThrow(RangeError);
    expect(() => formatDuration(1.5)).toThrow(RangeError);
  });
});
