import { describe, expect, it } from "vitest";
import { pageTitle, SITE_NAME } from "./siteName";

describe("pageTitle", () => {
  it("uses the English site name alone on the home page", () => {
    expect(SITE_NAME).toBe("Iceland Excursions");
    expect(pageTitle()).toBe("Iceland Excursions");
  });

  it("puts the page first and the site name after it", () => {
    expect(pageTitle("My bookings")).toBe("My bookings | Iceland Excursions");
  });
});
