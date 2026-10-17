/**
 * Builds the handbook search index served at /handbook-index.json (lib/handbook/search-build.ts):
 * one document per page and per H2 section of docs/. Git-ignored; written before `next dev` and
 * `next build` by scripts/build-search-index.ts (which also adds the handbook's pages to the
 * global palette index), and on its own with `npx tsx scripts/build-handbook-index.ts`.
 *
 * Budget: scripts/perf-budgets.ts (`handbookIndexBytes`). The excerpt length is the dial: when
 * the file grows past the budget, shorten HANDBOOK_EXCERPT_WORDS rather than dropping sections.
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import {
  buildHandbookSearchDocs,
  readHandbookSources,
  serializeHandbookIndex,
  type HandbookSearchSource,
} from "@/lib/handbook/search-build";
import { HANDBOOK_INDEX_PATH } from "@/lib/handbook/search-options";

export const DOCS_ROOT = (root = process.cwd()) => path.join(root, "docs");

/** Write public/handbook-index.json from `sources` and log its size. */
export function writeHandbookIndex(
  sources: readonly HandbookSearchSource[],
  root = process.cwd(),
): { documents: number; bytes: number; gzipBytes: number } {
  const { docs, file } = buildHandbookSearchDocs(sources);
  const json = serializeHandbookIndex(file);
  const target = path.join(root, HANDBOOK_INDEX_PATH);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, json);
  const bytes = Buffer.byteLength(json, "utf8");
  const gzipBytes = gzipSync(json).length;
  console.log(
    `handbook index: ${file.pages.length} page(s), ${docs.length} document(s), ${(bytes / 1024).toFixed(1)} KiB (${(gzipBytes / 1024).toFixed(1)} KiB gzipped) -> ${HANDBOOK_INDEX_PATH}`,
  );
  return { documents: docs.length, bytes, gzipBytes };
}

if (process.argv[1] && /build-handbook-index\.ts$/.test(process.argv[1])) {
  writeHandbookIndex(readHandbookSources(DOCS_ROOT()));
}
