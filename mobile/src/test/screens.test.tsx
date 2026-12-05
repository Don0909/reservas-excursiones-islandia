import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { setSimulatedNoSignal } from "../data/client";
import DepartureScreen from "../app/departure";
import RootLayout from "../app/_layout";
import TodayScreen from "../app/index";

// The app runs on the in-browser demo backend, filled with fictional bookings for today.
const routes = { _layout: RootLayout, index: TodayScreen, departure: DepartureScreen };
const today = new Date().toISOString().slice(0, 10);

afterEach(() => {
  setSimulatedNoSignal(false);
});

async function openDeparture(slug: string) {
  await renderRouter(routes, { initialUrl: `/departure?slug=${slug}&date=${today}` });
  return screen.findByText(/^0 of \d+ on board$/, {}, { timeout: 4000 });
}

describe("Today", () => {
  it("lists today's tours with guests and the sea for boat tours", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    expect(
      await screen.findByRole(
        "button",
        { name: /^Whale Watching from Reykjavík, \d+ guests/ },
        { timeout: 4000 },
      ),
    ).toBeTruthy();
    expect(screen.getAllByText(/m waves$/).length).toBeGreaterThan(0);
    expect(screen.getByText("Demo: simulate no signal")).toBeTruthy();
  });
});

describe("Departure", () => {
  it("checks a guest in, counts them on board, and can undo it", async () => {
    await openDeparture("glacier-hike");
    const first = screen.getAllByRole("button", { name: /^Check in / })[0];
    const guests = Number(/(\d+) guests?$/.exec(first.props.accessibilityLabel)?.[1]);

    await act(async () => {
      fireEvent.press(first);
    });
    expect(await screen.findByText(`${guests} of`, { exact: false })).toBeTruthy();
    const undo = await screen.findByRole("button", { name: /^Undo the check-in of / });

    await act(async () => {
      fireEvent.press(undo);
    });
    expect(await screen.findByText(/^0 of \d+ on board$/)).toBeTruthy();
  });

  it("keeps a check-in on the phone without signal and says it will sync", async () => {
    await openDeparture("glacier-hike");
    setSimulatedNoSignal(true);

    await act(async () => {
      fireEvent.press(screen.getAllByRole("button", { name: /^Check in / })[0]);
    });
    expect(
      await screen.findByText("Offline · 1 check-in will sync when the signal is back"),
    ).toBeTruthy();
    expect(screen.getByText(/not synced yet$/)).toBeTruthy();
  });

  it("finds a guest by name or code", async () => {
    await openDeparture("glacier-hike");
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText("Find a guest or code"), "nobody here");
    });
    expect(await screen.findByText(/No guest matches/)).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /^Check in / })).toHaveLength(0);
  });
});
