import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { Layout } from "./Layout";

describe("Layout", () => {
  it("links to the related fleet console project in a new tab", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="*" element={<p>Page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Logn, a fleet console" });
    expect(link).toHaveAttribute("href", "https://don0909.github.io/vessel-data-dashboard/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");

    const guide = within(footer).getByRole("link", { name: "the guide app" });
    expect(guide).toHaveAttribute(
      "href",
      "https://don0909.github.io/reservas-excursiones-islandia/guide/",
    );
  });
});
