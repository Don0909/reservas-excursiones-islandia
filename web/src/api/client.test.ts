import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./client";

function mockFetch(result: Response | Error) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => (result instanceof Response ? Promise.resolve(result) : Promise.reject(result))),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("returns the parsed JSON on success", async () => {
    mockFetch(Response.json({ ok: true }));
    await expect(apiRequest("/api/health")).resolves.toEqual({ ok: true });
  });

  it("turns an API error body into an ApiError", async () => {
    mockFetch(
      Response.json(
        { error: { code: "activity_not_found", message: "Activity not found." } },
        { status: 404 },
      ),
    );
    await expect(apiRequest("/api/x")).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
      code: "activity_not_found",
      message: "Activity not found.",
    });
  });

  it("handles error responses that are not JSON", async () => {
    mockFetch(new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(apiRequest("/api/x")).rejects.toMatchObject({
      status: 502,
      code: "unexpected_response",
    });
  });

  it("handles empty error responses", async () => {
    mockFetch(new Response(null, { status: 500 }));
    await expect(apiRequest("/api/x")).rejects.toMatchObject({
      status: 500,
      code: "unexpected_response",
    });
  });

  it("handles a successful response with invalid JSON", async () => {
    mockFetch(new Response("not json", { status: 200 }));
    await expect(apiRequest("/api/x")).rejects.toMatchObject({ code: "unexpected_response" });
  });

  it("reports network failures", async () => {
    mockFetch(new TypeError("Failed to fetch"));
    await expect(apiRequest("/api/x")).rejects.toMatchObject({
      status: 0,
      code: "network_error",
    });
  });

  it("does not hide cancelled requests", async () => {
    mockFetch(new DOMException("Aborted", "AbortError"));
    await expect(apiRequest("/api/x")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("sends JSON bodies with the right header", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/bookings", { method: "POST", body: { a: 1 } });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("sends custom headers together with the body headers", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/bookings", {
      method: "POST",
      body: {},
      headers: { "Idempotency-Key": "abc" },
    });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("abc");
    expect(headers["Content-Type"]).toBe("application/json");
  });
});
