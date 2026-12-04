import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { BoatTourStatus, SeaAlert } from "../../lib/sea";
import { SeaAlerts } from "./SeaAlerts";
import { SeaConditions } from "./SeaConditions";

const points = [
  { date: "2026-12-11", waveHeightM: 1.9 },
  { date: "2026-12-12", waveHeightM: 3.4 },
];

const tours: BoatTourStatus[] = [
  {
    slug: "whales",
    title: "Whale Watching",
    maxWaveHeightM: 3,
    days: [
      { date: "2026-12-11", status: "go", guests: 20, bookings: 5 },
      { date: "2026-12-12", status: "no-go", guests: 18, bookings: 4 },
    ],
  },
];

function alert(date: string, status: SeaAlert["status"], guests = 18, bookings = 4): SeaAlert {
  return {
    date,
    status,
    waveHeightM: 3.4,
    slug: "whales",
    title: "Whale Watching",
    guests,
    bookings,
  };
}

describe("SeaConditions", () => {
  it("describes the wave chart in words for screen readers", () => {
    render(<SeaConditions points={points} tours={tours} />);

    const chart = screen.getByRole("img", { name: /Wave height forecast/ });
    expect(chart).toHaveAccessibleName(
      "Wave height forecast Daily wave height between 1.9 m and 3.4 m, highest on Sat 12 Dec. Whale Watching limit: 3.0 m.",
    );
    expect(within(chart).getByText("Whale Watching limit 3.0 m")).toBeInTheDocument();
    expect(within(chart).getByText("3.4 m")).toBeInTheDocument();
  });

  it("shows waves and each boat tour's status per day, with a word and not only a colour", () => {
    render(<SeaConditions points={points} tours={tours} />);

    const table = screen.getByRole("table", { name: /sailing status/ });
    const wavesRow = within(table).getByRole("rowheader", { name: "Waves" }).closest("tr");
    expect(wavesRow).toHaveTextContent("1.9 m3.4 m");
    const tourRow = within(table)
      .getByRole("rowheader", { name: /Whale Watching/ })
      .closest("tr") as HTMLElement;
    expect(tourRow).toHaveTextContent("Limit 3.0 m");
    const cells = within(tourRow).getAllByRole("cell");
    expect(cells[0]).toHaveTextContent("Go");
    expect(cells[1]).toHaveTextContent("No-go");
  });
});

describe("SeaAlerts", () => {
  it("says so when nothing is at risk", () => {
    render(<SeaAlerts alerts={[]} />);
    expect(screen.getByText("No booked boat trip is at risk from the sea.")).toBeInTheDocument();
  });

  it("writes who to contact on no-go days and who to keep informed on caution days", () => {
    render(
      <SeaAlerts alerts={[alert("2026-12-12", "no-go"), alert("2026-12-13", "caution", 1, 1)]} />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(
      "No-goSat 12 Dec · 3.4 m waves forecastWhale Watching: 18 guests in 4 bookings to contact",
    );
    expect(items[1]).toHaveTextContent("Whale Watching: 1 guest in 1 booking to keep informed");
    expect(screen.getByText("2 departures at risk · 1 no-go")).toBeInTheDocument();
  });

  it("shows the first five and lets you expand the rest", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 7 }, (_, i) => alert(`2026-12-${10 + i}`, "caution"));
    render(<SeaAlerts alerts={many} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);

    await user.click(screen.getByRole("button", { name: "Show all 7 alerts" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});
