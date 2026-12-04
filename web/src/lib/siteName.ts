export const SITE_NAME = "Iceland Excursions";

/** Page title for the browser tab: "Page | Iceland Excursions", or the site name alone. */
export function pageTitle(page?: string): string {
  return page === undefined ? SITE_NAME : `${page} | ${SITE_NAME}`;
}
