/**
 * Builds the MiniSearch index served at /search-index.json (SPEC 5.14).
 *
 * TODO(M8): fill `docs` from content (lessons, projects, challenges, glossary, cheat sheets)
 * through `buildContent`. Until then this writes a valid, empty index so the client can load it.
 */
import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";
import { SEARCH_INDEX_PATH, SEARCH_OPTIONS, type SearchDoc } from "@/lib/search/options";

const docs: SearchDoc[] = [];
const index = new MiniSearch<SearchDoc>(SEARCH_OPTIONS);
index.addAll(docs);

const target = path.join(process.cwd(), SEARCH_INDEX_PATH);
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, JSON.stringify(index));
console.log(`search index: ${docs.length} document(s) -> ${SEARCH_INDEX_PATH}`);
