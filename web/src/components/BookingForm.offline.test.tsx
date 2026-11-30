import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, toIsoDate } from "../lib/dates";
import { BookingForm } from "./BookingForm";

const futureDate = toIsoDate(addDays(new Date(), 30));

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

describe("BookingForm when the browser reports being offline", () => {
  it("still tries the request and shows the error instead of waiting forever", async () => {
    const methods: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        methods.push(init?.method ?? "GET");
        return Promise.reject(new TypeError("Failed to fetch"));
      }),
    );
    onlineManager.setOnline(false);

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

    const user = userEvent.setup();
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: futureDate } });
    await user.type(screen.getByLabelText("Full name"), "Ana García");
    await user.type(screen.getByLabelText("Email"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: /book now/i }));

    expect(
      await screen.findByText("Could not reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(methods).toContain("POST");
    expect(screen.getByRole("button", { name: /book now/i })).toBeEnabled();
  });
});
