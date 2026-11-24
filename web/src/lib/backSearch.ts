export function getBackSearch(state: unknown): string {
  if (typeof state !== "object" || state === null) return "";
  const search = (state as { search?: unknown }).search;
  if (typeof search !== "string" || !search.startsWith("?") || search.length > 300) return "";
  return search;
}
