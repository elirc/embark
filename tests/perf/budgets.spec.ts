/**
 * Size budgets over the production build (milestone 12). Needs `npm run build` first; `npm run
 * perf` does that. Static files only: nothing here talks to the server. The size table includes
 * the compile-hint budget (every chunk under `<distDir>/static/chunks` starts with V8's
 * `//# allFunctionsCalledOnLoad`); the last test names the chunks that miss it.
 */
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  BUDGETS,
  compileHintRow,
  distDir,
  formatTable,
  kib,
  measureAll,
  measureRoute,
  overBudget,
  ROUTES,
} from "../../scripts/perf-budgets";

/** The repository root (this config lives in tests/perf). */
const root = () => path.resolve(test.info().config.rootDir, "..", "..");

test("first-load JavaScript, search index, sandbox runtime and compile hints stay inside their budgets", () => {
  const rows = measureAll(root());
  console.log(`\n${formatTable(rows)}\n`);
  expect(overBudget(rows).map((r) => `${r.name}: ${kib(r.bytes)} > ${kib(r.budget)}`)).toEqual([]);
});

test("the lesson page does not load CodeMirror in its first-load scripts", () => {
  const lesson = measureRoute(distDir(root()), ROUTES.lesson);
  const editorChunks = lesson.chunks.filter((c) => c.editor).map((c) => c.path);
  console.log(
    `lesson first load: ${kib(lesson.gzipBytes)} gzipped in ${lesson.chunks.length} chunks` +
      (editorChunks.length ? `; editor chunks: ${editorChunks.join(", ")}` : "; no editor chunk"),
  );
  // The editor is `next/dynamic` with ssr: false, so it arrives after hydration. The budget
  // table excludes it anyway; this test says so if the lazy boundary is ever lost.
  expect(editorChunks).toEqual([]);
  expect(lesson.gzipBytes).toBeLessThanOrEqual(BUDGETS.lessonFirstLoadGzipBytes);
});

test("every chunk under <distDir>/static/chunks carries the V8 compile hint", () => {
  // A plain `next build` skips `postbuild` (scripts/compile-hints.ts): about 380 ms more blocking
  // time on the lesson page. Deploy with `npm run build`; after a one-off build run
  // `npx tsx scripts/compile-hints.ts` with the same HOIST_DIST_DIR.
  const row = compileHintRow(distDir(root()));
  console.log(`compile hints: ${row.detail}`);
  expect(row.bytes, row.detail).toBe(0);
});
