/**
 * Client side of global search (SPEC 5.14): load the prebuilt index lazily (first open of the
 * palette), query it, and group results by type in a fixed order.
 *
 * Milestone 12 (performance): MiniSearch itself is loaded with `import()` together with the
 * index, so the header's search button does not put it in every page's first load.
 */
import type MiniSearch from "minisearch";
import type { SearchResult } from "minisearch";
import {
  SEARCH_GROUPS,
  SEARCH_INDEX_URL,
  SEARCH_OPTIONS,
  type SearchDoc,
  type SearchDocType,
  type StoredSearchFields,
} from "./options";

export type SearchIndex = MiniSearch<SearchDoc>;

export interface SearchHit extends StoredSearchFields {
  id: string;
  score: number;
}

export interface SearchGroup {
  type: SearchDocType;
  label: string;
  hits: SearchHit[];
}

let loading: Promise<SearchIndex> | null = null;

/** Fetch and parse the index once per page; a failed load can be retried. */
export function loadSearchIndex(fetcher: typeof fetch = fetch): Promise<SearchIndex> {
  loading ??= (async () => {
    const library = import("minisearch");
    library.catch(() => {}); // awaited below; never an unhandled rejection if the fetch fails first
    const response = await fetcher(SEARCH_INDEX_URL);
    if (!response.ok) throw new Error(`The search index could not be loaded (${response.status}).`);
    const { default: MiniSearchClass } = await library;
    return MiniSearchClass.loadJSON<SearchDoc>(await response.text(), SEARCH_OPTIONS);
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Tests: forget the cached index. */
export function resetSearchIndexForTests(): void {
  loading = null;
}

/** Group raw results by type (palette order), keeping score order inside each group. */
export function groupResults(results: readonly SearchResult[], perGroup = 6): SearchGroup[] {
  const byType = new Map<SearchDocType, SearchHit[]>();
  for (const r of results) {
    const type = r.type as SearchDocType;
    const hits = byType.get(type) ?? [];
    if (hits.length >= perGroup) continue;
    hits.push({
      id: String(r.id),
      score: r.score,
      type,
      title: String(r.title),
      excerpt: String(r.excerpt ?? ""),
      meta: String(r.meta ?? ""),
      href: String(r.href),
      ...(r.access === "pro" || r.access === "free" ? { access: r.access } : {}),
    });
    byType.set(type, hits);
  }
  return SEARCH_GROUPS.flatMap(({ type, label }) => {
    const hits = byType.get(type);
    return hits && hits.length > 0 ? [{ type, label, hits }] : [];
  });
}

/** Search and group. An empty query returns no groups. */
export function searchGrouped(index: SearchIndex, query: string, perGroup = 6): SearchGroup[] {
  const q = query.trim();
  if (!q) return [];
  return groupResults(index.search(q), perGroup);
}

/** Every hit in display order (keyboard navigation walks this list). */
export const flattenGroups = (groups: readonly SearchGroup[]): SearchHit[] =>
  groups.flatMap((g) => g.hits);
