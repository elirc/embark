/**
 * Client side of handbook search: load public/handbook-index.json lazily (the first search, then
 * cached in memory for the life of the page), query it with the palette's prefix and fuzzy rules
 * (lib/handbook/search-options.ts), and group the hits by page, best page first.
 *
 * Offline or with the file missing, loading fails quietly: the promise rejects with a
 * `HandbookSearchUnavailable` (nothing is logged) and the next search tries again.
 */
import type MiniSearch from "minisearch";
import type { SearchResult } from "minisearch";
import {
  HANDBOOK_INDEX_URL,
  HANDBOOK_INDEX_VERSION,
  HANDBOOK_SEARCH_OPTIONS,
  handbookAnchor,
  type HandbookIndexFile,
  type HandbookIndexPage,
  type HandbookIndexSection,
  type HandbookSearchDoc,
} from "./search-options";
import type { HandbookKind } from "./types";

export interface HandbookSearchIndex {
  search: MiniSearch<HandbookSearchDoc>;
  pages: HandbookIndexPage[];
  sections: HandbookIndexSection[];
}

/** One matched H2 section of a page. */
export interface HandbookHeadingHit {
  heading: string;
  /** `/handbook/<slug>#<anchor>`. */
  href: string;
  excerpt: string;
  score: number;
}

/** One page in the results, with the sections of it that matched. */
export interface HandbookResult {
  page: HandbookIndexPage;
  sectionTitle: string;
  /** The best score among the page's hits (results are sorted by it). */
  score: number;
  /** The page itself matched: its title, summary or key takeaways. */
  pageMatch: boolean;
  /** Matched sections, best first (capped). */
  headings: HandbookHeadingHit[];
  /** Matched sections before the cap. */
  headingCount: number;
  /** Document terms that matched (lower case), for highlighting. */
  terms: string[];
}

export interface HandbookSearchFilters {
  /** Section id ("08-system-design"); every section when absent. */
  section?: string | null;
  kind?: HandbookKind | null;
}

export interface HandbookSearchOptions extends HandbookSearchFilters {
  /** Most pages returned (default 50). */
  limit?: number;
  /** Most sections listed under each page (default 5). */
  headingsPerPage?: number;
}

/** Why the index could not be loaded (offline, missing file, stale format). */
export class HandbookSearchUnavailable extends Error {
  constructor(message = "Handbook search is not available right now.") {
    super(message);
    this.name = "HandbookSearchUnavailable";
  }
}

let loading: Promise<HandbookSearchIndex> | null = null;

/** Fetch and parse the index once per page; a failed load is forgotten so it can be retried. */
export function loadHandbookIndex(fetcher: typeof fetch = fetch): Promise<HandbookSearchIndex> {
  loading ??= (async () => {
    const library = import("minisearch");
    library.catch(() => {}); // awaited below; never an unhandled rejection if the fetch fails first
    let response: Response;
    try {
      response = await fetcher(HANDBOOK_INDEX_URL);
    } catch {
      throw new HandbookSearchUnavailable(
        typeof navigator !== "undefined" && navigator.onLine === false
          ? "Handbook search needs a connection the first time it is used."
          : undefined,
      );
    }
    if (!response.ok) throw new HandbookSearchUnavailable();
    const file = (await response.json().catch(() => null)) as HandbookIndexFile | null;
    if (!file || file.version !== HANDBOOK_INDEX_VERSION) throw new HandbookSearchUnavailable();
    const { default: MiniSearchClass } = await library;
    return {
      search: MiniSearchClass.loadJS<HandbookSearchDoc>(
        file.index as Parameters<typeof MiniSearchClass.loadJS>[0],
        HANDBOOK_SEARCH_OPTIONS,
      ),
      pages: file.pages,
      sections: file.sections,
    };
  })().catch((error: unknown) => {
    loading = null;
    throw error instanceof HandbookSearchUnavailable ? error : new HandbookSearchUnavailable();
  });
  return loading;
}

/** Tests: forget the cached index. */
export function resetHandbookIndexForTests(): void {
  loading = null;
}

/** Ranked results grouped by page. An empty query (or one of stop words only) returns none. */
export function searchHandbookIndex(
  index: HandbookSearchIndex,
  query: string,
  { section, kind, limit = 50, headingsPerPage = 5 }: HandbookSearchOptions = {},
): HandbookResult[] {
  const q = query.trim();
  if (!q) return [];
  const sectionTitles = new Map(index.sections.map((s) => [s.id, s.title]));
  const filter =
    section || kind
      ? (r: SearchResult) => {
          const page = index.pages[r.p as number];
          return !!page && (!section || page.section === section) && (!kind || page.kind === kind);
        }
      : undefined;
  const results = index.search.search(q, filter ? { filter } : {});
  const byPage = new Map<number, HandbookResult & { termSet: Set<string> }>();
  for (const r of results) {
    const p = r.p as number;
    const page = index.pages[p];
    if (!page) continue;
    let group = byPage.get(p);
    if (!group) {
      if (byPage.size >= limit) continue;
      group = {
        page,
        sectionTitle: sectionTitles.get(page.section) ?? page.section,
        score: r.score,
        pageMatch: false,
        headings: [],
        headingCount: 0,
        terms: [],
        termSet: new Set(),
      };
      byPage.set(p, group);
    }
    for (const t of r.terms) group.termSet.add(t);
    const heading = typeof r.h === "string" ? r.h : "";
    if (!heading) {
      group.pageMatch = true;
      continue;
    }
    group.headingCount++;
    if (group.headings.length < headingsPerPage) {
      const anchor = typeof r.a === "string" && r.a ? r.a : handbookAnchor(heading);
      group.headings.push({
        heading,
        href: `${page.href}#${anchor}`,
        excerpt: typeof r.e === "string" ? r.e : "",
        score: r.score,
      });
    }
  }
  // Results arrive best first, so each page's first hit is its best and the map is in order.
  return [...byPage.values()].map(({ termSet, ...group }) => ({ ...group, terms: [...termSet] }));
}

/** Load the index (once) and search it. */
export async function searchHandbook(
  query: string,
  options: HandbookSearchOptions = {},
): Promise<HandbookResult[]> {
  return searchHandbookIndex(await loadHandbookIndex(), query, options);
}

/** Every result link in display order: each page, then its matched sections. */
export function flattenHandbookResults(
  results: readonly HandbookResult[],
): { href: string; label: string }[] {
  return results.flatMap((r) => [
    { href: r.page.href, label: r.page.title },
    ...r.headings.map((h) => ({ href: h.href, label: `${r.page.title}: ${h.heading}` })),
  ]);
}

/**
 * `text` split into runs, `hit` marking the words that matched (`terms` as MiniSearch reports
 * them: lower case, whole document terms). Separators follow the index tokenizer.
 */
export function highlightRuns(
  text: string,
  terms: readonly string[],
): { text: string; hit: boolean }[] {
  if (terms.length === 0 || !text) return text ? [{ text, hit: false }] : [];
  const wanted = new Set(terms.map((t) => t.toLowerCase()));
  const runs: { text: string; hit: boolean }[] = [];
  for (const part of text.split(/([\s\-_.,;:!?()[\]{}"'`/\\|<>=+*&^%$#@~]+)/u)) {
    if (!part) continue;
    const hit = wanted.has(part.toLowerCase());
    const last = runs[runs.length - 1];
    if (last && last.hit === hit) last.text += part;
    else runs.push({ text: part, hit });
  }
  return runs;
}
