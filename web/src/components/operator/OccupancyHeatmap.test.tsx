import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { OccupancyRow } from "../../lib/occupancy";
import { OccupancyHeatmap } from "./OccupancyHeatmap";

const rows: OccupancyRow[] = [
  {
    slug: "glacier-hike",
    title: "Glacier Hike",
    cells: [
      { date: "2026-12-11", guests: 9, capacity: 10, ratio: 0.9, level: 5 },
      { date: "2026-12-12", guests: 1, capacity: 10, ratio: 0.1, level: 1 },
    ],
  },
  {
    slug: "ice-cave-visit",
    title: "Ice Cave Visit",
    cells: [
      { date: "2026-12-11", guests: 6, capacity: 12, ratio: 0.5, level: 3 },
      { date: "2026-12-12", guests: 0, capacity: 12, ratio: 0, level: 1 },
    ],
  },
];

function cell(tour: string, column: number) {
  const row = screen.getByRole("rowheader", { name: tour }).closest("tr") as HTMLElement;
  return within(row).getAllByRole("cell")[column];
}

describe("OccupancyHeatmap", () => {
  it("shows a table with a row per tour, a column per day and the percentage", () => {
    render(<OccupancyHeatmap rows={rows} />);

    const table = screen.getByRole("table", { name: /Percentage of daily seats booked/ });
    expect(within(table).getByRole("columnheader", { name: "Fri 11 Dec" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Sat 12 Dec" })).toBeInTheDocument();
    expect(cell("Glacier Hike", 0)).toHaveTextContent("90%");
    expect(cell("Ice Cave Visit", 1)).toHaveTextContent("0%");
  });

  it("colours cells by level, with the text colour that keeps the contrast", () => {
    render(<OccupancyHeatmap rows={rows} />);

    expect(cell("Glacier Hike", 0)).toHaveClass("bg-viz-seq-5", "text-canvas");
    expect(cell("Ice Cave Visit", 0)).toHaveClass("bg-viz-seq-3", "text-ink");
    expect(screen.getByRole("list", { name: "Occupancy legend" })).toHaveTextContent("80% or more");
  });

  it("switches to plain numbers when asked to show it as a table, and back", async () => {
    const user = userEvent.setup();
    render(<OccupancyHeatmap rows={rows} />);
    const toggle = screen.getByRole("button", { name: "Show as table" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("table", { name: /Guests booked out of daily seats/ }),
    ).toBeInTheDocument();
    expect(cell("Glacier Hike", 0)).toHaveTextContent("9 / 10");
    expect(cell("Glacier Hike", 0)).not.toHaveClass("bg-viz-seq-5");
    expect(screen.queryByRole("list", { name: "Occupancy legend" })).not.toBeInTheDocument();

    await user.click(toggle);
    expect(cell("Glacier Hike", 0)).toHaveTextContent("90%");
  });
});
