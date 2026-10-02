/**
 * Shared MiniSearch configuration (SPEC 5.14). The build script and the client search
 * dialog must use identical options or `MiniSearch.loadJSON` rejects the index.
 *
 * Size budget: every document is indexed on `title`, `keywords` and `text`, but only the few
 * fields the result list shows are stored (`type`, `title`, `excerpt`, `meta`, `href`).
 */
import type { Options, SearchOptions } from "minisearch";

export type SearchDocType = "lesson" | "project" | "challenge" | "term" | "cheatsheet";

/** Result groups, in the order the palette shows them. */
export const SEARCH_GROUPS: readonly { type: SearchDocType; label: string }[] = [
  { type: "lesson", label: "Lessons" },
  { type: "project", label: "Projects" },
  { type: "challenge", label: "Challenges" },
  { type: "term", label: "Glossary" },
  { type: "cheatsheet", label: "Cheat sheets" },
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
}

/** What a search result carries (the stored fields). */
export interface StoredSearchFields {
  type: SearchDocType;
  title: string;
  excerpt: string;
  meta: string;
  href: string;
}

export const SEARCH_INDEX_PATH = "public/search-index.json";
/** URL the client fetches. */
export const SEARCH_INDEX_URL = "/search-index.json";
/** Longest stored excerpt, in characters. */
export const EXCERPT_LENGTH = 110;

export const SEARCH_QUERY_OPTIONS: SearchOptions = {
  boost: { title: 4, keywords: 2 },
  prefix: true,
  // Typos are forgiven on longer words only; "let" should not match "net".
  fuzzy: (term) => (term.length > 4 ? 0.2 : false),
  combineWith: "AND",
};

export const SEARCH_OPTIONS: Options<SearchDoc> = {
  fields: ["title", "keywords", "text"],
  storeFields: ["type", "title", "excerpt", "meta", "href"],
  // Hyphenated slugs and concepts ("template-literal") match "template literal".
  tokenize: (text) => text.split(/[\s\-_.,;:!?()[\]{}"'`/\\|<>=+*&^%$#@~]+/u).filter(Boolean),
  searchOptions: SEARCH_QUERY_OPTIONS,
};
