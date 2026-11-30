import { afterEach, describe, expect, it, vi } from "vitest";
import { newIdempotencyKey } from "./idempotencyKey";

const SERVER_FORMAT = /^[A-Za-z0-9_-]{16,64}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("newIdempotencyKey", () => {
  it("creates keys the server accepts, different every time", () => {
    const keys = new Set(Array.from({ length: 50 }, () => newIdempotencyKey()));
    expect(keys.size).toBe(50);
    for (const key of keys) {
      expect(key).toMatch(SERVER_FORMAT);
    }
  });

  it("still works where crypto.randomUUID is not available", () => {
    const original = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: original.getRandomValues.bind(original) });

    const first = newIdempotencyKey();
    const second = newIdempotencyKey();
    expect(first).toMatch(SERVER_FORMAT);
    expect(second).toMatch(SERVER_FORMAT);
    expect(first).not.toBe(second);
  });
});
