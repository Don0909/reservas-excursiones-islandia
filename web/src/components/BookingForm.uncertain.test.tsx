import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, toIsoDate } from "../lib/dates";
import { BookingForm } from "./BookingForm";

const futureDate = toIsoDate(addDays(new Date(), 30));

const createdBooking = {
  referenceCode: "RI-ABCDEFGHJK",
  activitySlug: "glacier-hike",
  activityTitle: "Glacier Hike",
  date: futureDate,
  guests: 1,
  customerName: "Ana García",
  status: "confirmed",
  totalPriceIsk: 19900,
  createdAt: "2026-11-24T12:00:00.000Z",
};

function mockApiFailingOnce() {
  const keys: string[] = [];
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        keys.push((init.headers as Record<string, string>)["Idempotency-Key"] as string);
        return calls++ === 0
          ? Promise.reject(new TypeError("Failed to fetch"))
          : Promise.resolve(Response.json(createdBooking, { status: 201 }));
      }
      if (String(input).includes("/availability")) {
        return Promise.resolve(
          Response.json({ date: futureDate, maxGuests: 24, booked: 0, available: 24 }),
        );
      }
      return Promise.resolve(
        Response.json({ error: { code: "route_not_found", message: "x" } }, { status: 404 }),
      );
    }),
  );
  return { keys };
}

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BookingForm
        activity={{
          slug: "glacier-hike",
          title: "Glacier Hike",
          priceIsk: 19900,
          maxGuestsPerDay: 24,
        }}
      />
    </QueryClientProvider>,
  );
}

async function failOnce(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: futureDate } });
  await user.type(screen.getByLabelText("Full name"), "Ana García");
  await user.type(screen.getByLabelText("Email"), "ana@example.com");
  await user.click(screen.getByRole("button", { name: /book now/i }));
  await screen.findByText(/safe to try again/i);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BookingForm after an uncertain failure", () => {
  it("locks the details, so a retry always repeats the very same booking", async () => {
    const { keys } = mockApiFailingOnce();
    const user = userEvent.setup();
    renderForm();

    await failOnce(user);
    expect(screen.getByLabelText("Full name")).toBeDisabled();
    expect(screen.getByLabelText("Date")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /book now/i }));
    expect(await screen.findByText("RI-ABCDEFGHJK")).toBeInTheDocument();
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it("lets the user start over with a new key, after warning about a possible duplicate", async () => {
    const { keys } = mockApiFailingOnce();
    const user = userEvent.setup();
    renderForm();

    await failOnce(user);
    expect(screen.getByText(/may create a second booking/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit details and start over" }));
    expect(screen.getByLabelText("Full name")).toBeEnabled();

    await user.type(screen.getByLabelText("Full name"), " Maria");
    await user.click(screen.getByRole("button", { name: /book now/i }));
    expect(await screen.findByText("RI-ABCDEFGHJK")).toBeInTheDocument();

    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });
});
