import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { createDemoBackend } from "./demo/demoBackend";
import type { Theme } from "./lib/theme";
import { axeViolations } from "./test/axe";

const NOW = new Date("2026-11-24T12:00:00Z");

function renderAt(path: string, theme: Theme, withDemoBookings = false) {
  const backend = createDemoBackend({ now: () => NOW, latencyMs: 0, withDemoBookings });
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    backend.fetch(String(input), init),
  );
  // Same as public/theme-init.js does before React starts.
  localStorage.setItem("theme", theme);
  document.documentElement.setAttribute("data-theme", theme);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { backend, container: view.container };
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

describe.each<Theme>(["light", "dark"])("accessibility (axe) in %s theme", (theme) => {
  it("home page has no violations", async () => {
    const { container } = renderAt("/", theme);
    expect(await screen.findByText(/Showing \d+ activities/)).toBeInTheDocument();

    expect(await axeViolations(container)).toEqual([]);
  });

  it("activity page, including the booking form, has no violations", async () => {
    const { container } = renderAt("/activities/glacier-hike", theme);
    expect(await screen.findByRole("heading", { name: "Glacier Hike" })).toBeInTheDocument();

    expect(await axeViolations(container)).toEqual([]);
  });

  it("My bookings has no violations: empty, with errors and with a booking found", async () => {
    const user = userEvent.setup();
    const { backend, container } = renderAt("/bookings", theme);
    const created = await backend.fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activitySlug: "glacier-hike",
        date: "2026-12-10",
        guests: 2,
        customerName: "Test Guest",
        customerEmail: "guest@example.com",
      }),
    });
    const { referenceCode } = (await created.json()) as { referenceCode: string };
    const lookUp = await screen.findByRole("button", { name: /look up booking/i });

    expect(await axeViolations(container)).toEqual([]);

    await user.click(lookUp);
    expect(screen.getByText("Please enter your reference code.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);

    await user.type(screen.getByLabelText("Reference code"), referenceCode);
    await user.type(screen.getByLabelText("Email"), "guest@example.com");
    await user.click(lookUp);
    expect(await screen.findByText("Booking found")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("operator dashboard has no violations, in both occupancy views and with all alerts", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/operator", theme, true);
    expect(await screen.findByRole("heading", { name: "Sea conditions" })).toBeInTheDocument();

    expect(await axeViolations(container)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Show as table" }));
    await user.click(screen.getByRole("button", { name: /Show all \d+ alerts/ }));
    expect(await axeViolations(container)).toEqual([]);
  });
});
