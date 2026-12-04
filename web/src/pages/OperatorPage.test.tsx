import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDemoBackend } from "../demo/demoBackend";
import { computeOperatorKpis } from "../lib/operatorKpis";
import type { OperatorOverview } from "../types/operator";
import { OperatorPage } from "./OperatorPage";

const NOW = new Date("2027-01-04T09:00:00Z");

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <OperatorPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function useDemoApi() {
  const backend = createDemoBackend({ now: () => NOW, latencyMs: 0, withDemoBookings: true });
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    backend.fetch(String(input), init),
  );
  return backend;
}

function tile(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  return within(term.parentElement as HTMLElement);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OperatorPage", () => {
  it("shows the range and the four indicators computed from the overview", async () => {
    const backend = useDemoApi();
    const response = await backend.fetch("/api/operator/overview");
    const kpis = computeOperatorKpis((await response.json()) as OperatorOverview);

    renderPage();

    expect(
      await screen.findByText(/Next 14 days · 4–17 Jan 2027 · Demo bookings/),
    ).toBeInTheDocument();
    expect(
      tile("Guests next 7 days").getByText(kpis.guestsNext7Days.toLocaleString("en-US")),
    ).toBeInTheDocument();
    expect(
      tile("Average occupancy").getByText(`${Math.round(kpis.averageOccupancy * 100)}%`),
    ).toBeInTheDocument();
    expect(tile("Booked revenue").getByText(/M ISK$/)).toBeInTheDocument();
    expect(
      tile("Bookings at risk from the sea").getByText(String(kpis.bookingsAtRisk)),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Occupancy" })).toBeInTheDocument();
    const occupancy = screen.getByRole("table", { name: /Percentage of daily seats booked/ });
    expect(within(occupancy).getAllByRole("rowheader")).toHaveLength(8);
    expect(screen.getByRole("heading", { name: "Alerts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sea conditions" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Wave height forecast/ })).toBeInTheDocument();
  });

  it("shows an error with a retry button when the API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          Response.json({ error: { code: "internal_error", message: "Boom." } }, { status: 500 }),
        ),
      ),
    );
    renderPage();

    expect(await screen.findByRole("alert")).toBeInTheDocument();

    useDemoApi();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Average occupancy")).toBeInTheDocument();
  });
});
