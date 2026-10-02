/**
 * Shared MiniSearch configuration (SPEC 5.14). The build script and the client search
 * dialog must use identical options or `MiniSearch.loadJSON` rejects the index.
 */
import type { Options } from "minisearch";

export type SearchDocType = "lesson" | "project" | "challenge" | "term" | "cheatsheet";

export interface SearchDoc {
  /** `<type>:<id>`, unique across types. */
  id: string;
  type: SearchDocType;
  title: string;
  /** Short text: summary, pitch or definition. */
  text: string;
  /** Track slug, when the item belongs to one. */
  track?: string;
  /** Route to open. */
  href: string;
}

export const SEARCH_INDEX_PATH = "public/search-index.json";

export const SEARCH_OPTIONS: Options<SearchDoc> = {
  fields: ["title", "text"],
  storeFields: ["type", "title", "text", "track", "href"],
  searchOptions: { boost: { title: 3 }, prefix: true, fuzzy: 0.2 },
};
