/**
 * Shared MiniSearch configuration (SPEC 5.14). The build script and the client search
 * dialog must use identical options or `MiniSearch.loadJSON` rejects the index.
 *
 * Size budget: every document is indexed on `title`, `keywords` and `text`, but only the few
 * fields the result list shows are stored (`type`, `title`, `excerpt`, `meta`, `href`).
 */
import type { Options, SearchOptions } from "minisearch";

export type SearchDocType =
  "lesson" | "project" | "challenge" | "term" | "cheatsheet" | "studio" | "practice" | "handbook";

/** Result groups, in the order the palette shows them. */
export const SEARCH_GROUPS: readonly { type: SearchDocType; label: string }[] = [
  { type: "lesson", label: "Lessons" },
  { type: "project", label: "Projects" },
  { type: "challenge", label: "Challenges" },
  { type: "studio", label: "Learning Studio" },
  { type: "practice", label: "Practice bank" },
  { type: "term", label: "Glossary" },
  { type: "cheatsheet", label: "Cheat sheets" },
  { type: "handbook", label: "Handbook" },
];

export interface SearchDoc {
  /** `<type>:<id>`, unique across types. */
  id: string;
  type: SearchDocType;
  title: string;
  /** Indexed, not stored: summary, statement, pitch or definition as plain text. */
  text: string;
  /** Indexed, not stored: concepts, section headings, difficulty, track title. */
  keywords: string;
  /** Stored: one short line for the result list. */
  excerpt: string;
  /** Stored: context such as "First steps · Easy". */
  meta: string;
  /** Route to open. */
  href: string;
  /** Stored: lessons, projects and challenges only, for the Pro badge while billing is on. */
  access?: "free" | "pro";
}

/** What a search result carries (the stored fields). */
export interface StoredSearchFields {
  type: SearchDocType;
  title: string;
  excerpt: string;
  meta: string;
  href: string;
  access?: "free" | "pro";
}

export const SEARCH_INDEX_PATH = "public/search-index.json";
/** URL the client fetches. */
export const SEARCH_INDEX_URL = "/search-index.json";
/** Longest stored excerpt, in characters (90 keeps the index inside milestone 12's budget). */
export const EXCERPT_LENGTH = 90;

/**
 * Words that are never indexed or searched (milestone 12 size budget). Each of these sat in
 * hundreds of documents and together they were an eighth of the index; with `combineWith:
 * "AND"` they are dropped from queries too, so "the event loop" still finds the lesson.
 */
export const STOP_WORDS: ReadonlySet<string> = new Set(
  (
    "a an the and or of to in is it that this with for on as be by are you your at from into " +
    "when its if then than not no can one each every so has have had was were will would also " +
    "any some all more most how what which who"
  ).split(" "),
);

/** Lower-cases, drops stop words and one-character tokens; applied to documents and queries. */
export function processSearchTerm(term: string): string | null {
  const lower = term.toLowerCase();
  return lower.length < 2 || STOP_WORDS.has(lower) ? null : lower;
}

export const SEARCH_QUERY_OPTIONS: SearchOptions = {
  boost: { title: 4, keywords: 2 },
  prefix: true,
  // Typos are forgiven on longer words only; "let" should not match "net".
  fuzzy: (term) => (term.length > 4 ? 0.2 : false),
  combineWith: "AND",
};

export const SEARCH_OPTIONS: Options<SearchDoc> = {
  fields: ["title", "keywords", "text"],
  storeFields: ["type", "title", "excerpt", "meta", "href", "access"],
  // Hyphenated slugs and concepts ("template-literal") match "template literal".
  tokenize: (text) => text.split(/[\s\-_.,;:!?()[\]{}"'`/\\|<>=+*&^%$#@~]+/u).filter(Boolean),
  processTerm: processSearchTerm,
  searchOptions: SEARCH_QUERY_OPTIONS,
};
