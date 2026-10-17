/**
 * Builds the MiniSearch index served at /search-index.json (SPEC 5.14) from every lesson,
 * project, challenge, glossary term, cheat sheet and handbook page (lib/search/build.ts), and
 * the handbook's own section index at /handbook-index.json (scripts/build-handbook-index.ts)
 * from the same walk of docs/. Runs before `next dev` and `next build`, and as
 * `npm run build:search`.
 *
 * Content errors are reported but do not stop the index: the validator owns content
 * correctness, and a partial index is better than a broken dev server.
 */
import fs from "node:fs";
import path from "node:path";
import { buildContent } from "@/lib/content/core";
import { registry } from "@/lib/content/registry.generated";
import { readHandbookSources } from "@/lib/handbook/search-build";
import { buildHandbookPaletteDocs, buildSearchDocs, buildSearchIndex } from "@/lib/search/build";
import { SEARCH_INDEX_PATH } from "@/lib/search/options";
import { buildStudioSearchDocs } from "@/lib/search/studio";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { PRACTICE_FAMILIES } from "@/lib/practice/metadata";
import { DOCS_ROOT, writeHandbookIndex } from "./build-handbook-index";

const { content, issues } = buildContent(registry, path.join(process.cwd(), "content"));
const errors = issues.filter((i) => i.severity === "error");
if (errors.length > 0) {
  console.warn(
    `search index: ${errors.length} content error(s) left some items out (run npm run validate:content)`,
  );
}

const handbook = readHandbookSources(DOCS_ROOT());
const docs = [
  ...buildSearchDocs(content),
  ...buildStudioSearchDocs(STUDIO_CONCEPTS, PRACTICE_FAMILIES),
  ...buildHandbookPaletteDocs(handbook),
];
const json = buildSearchIndex(docs);
const target = path.join(process.cwd(), SEARCH_INDEX_PATH);
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, json);
const counts = docs.reduce<Record<string, number>>((acc, d) => {
  acc[d.type] = (acc[d.type] ?? 0) + 1;
  return acc;
}, {});
console.log(
  `search index: ${docs.length} document(s) (${Object.entries(counts)
    .map(([t, n]) => `${n} ${t}`)
    .join(
      ", ",
    )}), ${(Buffer.byteLength(json, "utf8") / 1024).toFixed(1)} KiB -> ${SEARCH_INDEX_PATH}`,
);

writeHandbookIndex(handbook);
