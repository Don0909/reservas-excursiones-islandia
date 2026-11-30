import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, toIsoDate } from "../lib/dates";
import { BookingForm } from "./BookingForm";

const activity = {
  slug: "glacier-hike",
  title: "Glacier Hike",
  priceIsk: 19900,
  maxGuestsPerDay: 24,
};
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

interface MockOptions {
  available?: number;
  post?: () => Response | Promise<Response>;
}

function mockApi(options: MockOptions = {}) {
  const posts: unknown[] = [];
  const keys: (string | undefined)[] = [];
  const available = options.available ?? 24;
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push(JSON.parse(String(init.body)));
      keys.push((init.headers as Record<string, string>)["Idempotency-Key"]);
      return Promise.resolve(
        options.post ? options.post() : Response.json(createdBooking, { status: 201 }),
      );
    }
    if (String(input).includes("/availability")) {
      return Promise.resolve(
        Response.json({ date: futureDate, maxGuests: 24, booked: 24 - available, available }),
      );
    }
    return Promise.resolve(
      Response.json(
        { error: { code: "route_not_found", message: "Route not found." } },
        { status: 404 },
      ),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return { posts, keys };
}

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BookingForm activity={activity} />
    </QueryClientProvider>,
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: futureDate } });
  await user.type(screen.getByLabelText("Full name"), "Ana García");
  await user.type(screen.getByLabelText("Email"), "ana@example.com");
}

const bookButton = () => screen.getByRole("button", { name: /book now/i });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BookingForm", () => {
  it("shows validation errors, focuses the first one and sends nothing", async () => {
    const { posts } = mockApi();
    const user = userEvent.setup();
    renderForm();

    await user.click(bookButton());

    expect(screen.getByText("Please choose a date.")).toBeInTheDocument();
    expect(screen.getByText("Please enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Please enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toHaveFocus();
    expect(screen.getByLabelText("Date")).toHaveAttribute("aria-invalid", "true");
    expect(posts).toHaveLength(0);
  });

  it("shows the spots left for the chosen date", async () => {
    mockApi({ available: 6 });
    renderForm();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: futureDate } });

    expect(await screen.findByText("6 spots left on this date.")).toBeInTheDocument();
  });

  it("tells the user when the date is sold out", async () => {
    mockApi({ available: 0 });
    renderForm();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: futureDate } });

    expect(await screen.findByText("Sold out on this date.")).toBeInTheDocument();
  });

  it("books and shows the reference code", async () => {
    const { posts } = mockApi();
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());

    expect(await screen.findByText("RI-ABCDEFGHJK")).toBeInTheDocument();
    expect(posts).toEqual([
      {
        activitySlug: "glacier-hike",
        date: futureDate,
        guests: 1,
        customerName: "Ana García",
        customerEmail: "ana@example.com",
      },
    ]);
  });

  it("sends an idempotency key in a header, not in the body", async () => {
    const { posts, keys } = mockApi();
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());
    await screen.findByText("RI-ABCDEFGHJK");

    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(JSON.stringify(posts[0])).not.toContain(keys[0] as string);
  });

  it("does not send twice when the button is pressed repeatedly", async () => {
    const { posts } = mockApi({ post: () => new Promise<Response>(() => {}) });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.dblClick(bookButton());

    await waitFor(() => expect(posts).toHaveLength(1));
    expect(screen.getByRole("button", { name: /^booking/i })).toBeDisabled();
    expect(posts).toHaveLength(1);
  });

  it("shows the server message when there are not enough spots, keeping the data", async () => {
    mockApi({
      post: () =>
        Response.json(
          {
            error: {
              code: "not_enough_capacity",
              message: "Only 3 spots are left on the selected date.",
            },
          },
          { status: 409 },
        ),
    });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());

    expect(
      await screen.findByText("Only 3 spots are left on the selected date."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("Ana García");
  });

  it("keeps what the user typed when the network fails", async () => {
    mockApi({ post: () => Promise.reject(new TypeError("Failed to fetch")) });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());

    expect(
      await screen.findByText("Could not reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
  });

  it("retries with the same key after a network failure, so it is safe to try again", async () => {
    let calls = 0;
    const { keys } = mockApi({
      post: () =>
        calls++ === 0
          ? Promise.reject(new TypeError("Failed to fetch"))
          : Response.json(createdBooking, { status: 201 }),
    });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());
    expect(await screen.findByText(/safe to try again/i)).toBeInTheDocument();

    await user.click(bookButton());
    expect(await screen.findByText("RI-ABCDEFGHJK")).toBeInTheDocument();

    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it("uses a new key when the user changes the data after a failure", async () => {
    let calls = 0;
    const { keys } = mockApi({
      post: () =>
        calls++ === 0
          ? Promise.reject(new TypeError("Failed to fetch"))
          : Response.json(createdBooking, { status: 201 }),
    });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());
    await screen.findByText(/safe to try again/i);

    await user.type(screen.getByLabelText("Full name"), " Maria");
    await user.click(bookButton());
    await screen.findByText("RI-ABCDEFGHJK");

    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("shows field errors sent by the server next to their field", async () => {
    mockApi({
      post: () =>
        Response.json(
          {
            error: {
              code: "invalid_body",
              message: "Some fields are not valid.",
              details: [{ field: "customerEmail", message: "Invalid email address" }],
            },
          },
          { status: 400 },
        ),
    });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());

    expect(await screen.findByText("Invalid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("hides technical details when the server fails", async () => {
    mockApi({
      post: () =>
        Response.json(
          { error: { code: "internal_error", message: "database exploded" } },
          { status: 500 },
        ),
    });
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());

    expect(
      await screen.findByText("The server had a problem. Please try again in a moment."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/exploded/)).not.toBeInTheDocument();
  });

  it("lets the user make another booking after a success", async () => {
    mockApi();
    const user = userEvent.setup();
    renderForm();

    await fillForm(user);
    await user.click(bookButton());
    await user.click(await screen.findByRole("button", { name: "Make another booking" }));

    expect(screen.getByLabelText("Full name")).toHaveValue("");
    expect(bookButton()).toBeEnabled();
  });
});
