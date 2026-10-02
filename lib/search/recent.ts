/**
 * Recent searches for the palette, per device in localStorage. Every access is wrapped in
 * try/catch: storage can be missing or blocked (private windows), and search must still work.
 */
export const RECENT_SEARCHES_KEY = "hoist-recent-searches";
export const MAX_RECENT = 5;

export function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter((q): q is string => typeof q === "string" && q.trim() !== "")
          .slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

/** Put `query` first (case-insensitive de-duplication) and keep the newest few. */
export function addRecentSearch(query: string): string[] {
  const q = query.trim();
  if (!q) return getRecentSearches();
  const next = [q, ...getRecentSearches().filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(
    0,
    MAX_RECENT,
  );
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the list just is not remembered.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // ignore
  }
}
