import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingsPage } from "./BookingsPage";

const booking = {
  referenceCode: "RI-ABCDEFGHJK",
  activitySlug: "glacier-hike",
  activityTitle: "Glacier Hike",
  date: "2026-12-10",
  guests: 2,
  customerName: "Ana García",
  status: "confirmed",
  totalPriceIsk: 39800,
  createdAt: "2026-11-24T12:00:00.000Z",
};

function mockApi(respond: () => Response | Promise<Response> = () => Response.json(booking)) {
  const posts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      posts.push(JSON.parse(String(init?.body)));
      return Promise.resolve(respond());
    }),
  );
  return { posts };
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Reference code"), "ri-abcdefghjk");
  await user.type(screen.getByLabelText("Email"), "ana@example.com");
}

const lookupButton = () => screen.getByRole("button", { name: /look up booking/i });

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

describe("BookingsPage", () => {
  it("shows validation errors, focuses the first one and sends nothing", async () => {
    const { posts } = mockApi();
    const user = userEvent.setup();
    renderPage();

    await user.click(lookupButton());

    expect(screen.getByText("Please enter your reference code.")).toBeInTheDocument();
    expect(screen.getByText("Please enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Reference code")).toHaveFocus();
    expect(posts).toHaveLength(0);
  });

  it("finds a booking, cleaning up the code before sending it", async () => {
    const { posts } = mockApi();
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());

    expect(await screen.findByText("Booking found")).toBeInTheDocument();
    expect(posts).toEqual([{ referenceCode: "RI-ABCDEFGHJK", customerEmail: "ana@example.com" }]);
    expect(screen.getByRole("link", { name: "Glacier Hike" })).toHaveAttribute(
      "href",
      "/activities/glacier-hike",
    );
    expect(screen.getByText("39,800 ISK")).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
  });

  it("shows a generic message when nothing matches and keeps what was typed", async () => {
    mockApi(() =>
      Response.json(
        { error: { code: "booking_not_found", message: "No booking matches those details." } },
        { status: 404 },
      ),
    );
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());

    expect(await screen.findByText("No booking matches those details.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
  });

  it("shows hostile names as plain text", async () => {
    mockApi(() => Response.json({ ...booking, customerName: "<img src=x onerror=alert(1)>" }));
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());

    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  it("does not send twice when the button is pressed repeatedly", async () => {
    const { posts } = mockApi(() => new Promise<Response>(() => {}));
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.dblClick(lookupButton());

    await waitFor(() => expect(posts).toHaveLength(1));
    expect(screen.getByRole("button", { name: /^looking/i })).toBeDisabled();
    expect(posts).toHaveLength(1);
  });

  it("keeps what the user typed when the network fails", async () => {
    mockApi(() => Promise.reject(new TypeError("Failed to fetch")));
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());

    expect(
      await screen.findByText("Could not reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
  });

  it("hides technical details when the server fails", async () => {
    mockApi(() =>
      Response.json(
        { error: { code: "internal_error", message: "database exploded" } },
        { status: 500 },
      ),
    );
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());

    expect(
      await screen.findByText("The server had a problem. Please try again in a moment."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/exploded/)).not.toBeInTheDocument();
  });

  it("clears the form when looking up another booking", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());
    await user.click(await screen.findByRole("button", { name: "Look up another booking" }));

    expect(screen.getByLabelText("Reference code")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("never stores the code or the email in the browser", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();

    await fill(user);
    await user.click(lookupButton());
    await screen.findByText("Booking found");

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
