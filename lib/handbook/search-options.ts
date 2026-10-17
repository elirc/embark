/**
 * Handbook search (docs/ rendered at /handbook): the shape of public/handbook-index.json and the
 * MiniSearch options shared by the builder (lib/handbook/search-build.ts, run by
 * scripts/build-handbook-index.ts) and the client (lib/handbook/search.ts). Both sides must use
 * identical options or `MiniSearch.loadJS` rejects the index. Isomorphic: no Node imports.
 *
 * The global palette index (public/search-index.json) only knows each page's title, section and
 * summary; this one covers every H2 section of every page, so it is a separate file, fetched the
 * first time someone searches the handbook.
 *
 * Size: the file is one table of pages (stored once, referenced by number) plus a MiniSearch
 * index whose documents store only a page number, the heading, an anchor when it cannot be
 * derived from the heading, and a short excerpt. Page titles are indexed on the page document
 * only, so a title match ranks the page itself rather than every one of its sections. Excerpts
 * are the dial: at 48 words the file was 1.9 MiB (570 KiB gzipped), so they were shortened to
 * 20 words rather than dropping sections (scripts/perf-budgets.ts has the measured size).
 */
import type { Options, SearchOptions } from "minisearch";
import { processSearchTerm, SEARCH_OPTIONS } from "@/lib/search/options";
import type { HandbookKind } from "./types";

export const HANDBOOK_INDEX_PATH = "public/handbook-index.json";
/** URL the client fetches. */
export const HANDBOOK_INDEX_URL = "/handbook-index.json";
/** Bumped when the file's shape changes; the client ignores a file with another version. */
export const HANDBOOK_INDEX_VERSION = 1;

/** Words of a section's text kept as its excerpt (indexed and shown under the heading). */
export const HANDBOOK_EXCERPT_WORDS = 20;

/** A page of the handbook as the index lists it (stored once, referenced by number). */
export interface HandbookIndexPage {
  slug: string;
  /** `/handbook/<slug>`. */
  href: string;
  title: string;
  /** Section id ("08-system-design", "start", "templates"). */
  section: string;
  kind: HandbookKind;
  /** One-sentence summary as plain text. */
  summary: string;
}

/** A handbook section as the index lists it (for the filters). */
export interface HandbookIndexSection {
  id: string;
  title: string;
}

/**
 * One search document: a page (no `h`: its title, summary and key takeaways) or one H2 section of
 * a page (its heading, the H3s under it and the first words of its text).
 */
export interface HandbookSearchDoc {
  /** Document number (unique). */
  id: number;
  /** Stored: index into `HandbookIndexFile.pages`. */
  p: number;
  /** Stored and indexed: the H2 heading as plain text (section documents only). */
  h?: string;
  /** Stored: the heading's anchor id, when it is not `handbookAnchor(h)` (a repeated heading). */
  a?: string;
  /** Stored and indexed: the first words of the section text. */
  e?: string;
  /** Indexed: the H3 headings under the H2. */
  sub?: string;
  /** Indexed: the page title (page documents only; the client reads it from `pages`). */
  title?: string;
  /** Indexed: the page summary (page documents only). */
  summary?: string;
  /** Indexed: the page's key takeaways in full (page documents only). */
  takeaways?: string;
}

/** public/handbook-index.json. */
export interface HandbookIndexFile {
  version: number;
  sections: HandbookIndexSection[];
  pages: HandbookIndexPage[];
  /** `miniSearch.toJSON()`, for `MiniSearch.loadJS`. */
  index: unknown;
}

/**
 * github-slugger's slug for a heading (no de-duplication): the id a rendered heading carries the
 * first time its text appears. A copy of `githubSlug` in lib/handbook/parse.ts, which the client
 * cannot import (it uses node:path); the unit test keeps the two equal.
 */
export function handbookAnchor(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

/** Field boosts: a title match beats a heading match, which beats a match in the text. */
export const HANDBOOK_BOOST = { title: 6, h: 3, sub: 1.5, summary: 1.2, e: 1, takeaways: 0.8 };

export const HANDBOOK_QUERY_OPTIONS: SearchOptions = {
  boost: HANDBOOK_BOOST,
  // Prefix and fuzzy matching as the global palette does it (lib/search/options.ts).
  prefix: true,
  fuzzy: (term) => (term.length > 4 ? 0.2 : false),
  combineWith: "AND",
};

export const HANDBOOK_SEARCH_OPTIONS: Options<HandbookSearchDoc> = {
  fields: ["title", "h", "sub", "summary", "e", "takeaways"],
  storeFields: ["p", "h", "a", "e"],
  tokenize: SEARCH_OPTIONS.tokenize,
  processTerm: processSearchTerm,
  searchOptions: HANDBOOK_QUERY_OPTIONS,
};
