/**
 * Performance budgets over the production build output (milestone 12, SPEC 8 and 10).
 *
 *   npm run build && npm run perf:budgets        # prints a table, exit 1 when over
 *
 * Budgets (DECISIONS.md, milestone 12 and the fourth Studio expansion):
 *
 * | What                                                   | Budget            |
 * | ------------------------------------------------------ | ----------------- |
 * | Landing page first-load JavaScript                     | 200 KiB (gzipped) |
 * | Lesson page first-load JavaScript, editor chunk aside  | 300 KiB (gzipped) |
 * | Search index (public/search-index.json)                | 800 KiB (on disk) |
 * | Sandbox runtime (public/sandbox/runtime.js)            | 120 KiB (on disk) |
 *
 * "First-load JavaScript" is what `next build` used to print for every route (Next 16 prints
 * only the route list): the gzipped size of every script the route's HTML loads before it is
 * interactive. Scripts marked `nomodule` (polyfills for browsers without ES modules) are left
 * out, because a browser that runs the app never downloads them. The CodeMirror editor is loaded
 * with `next/dynamic` (lib/editor/LazyCodeEditor.tsx) after hydration, so its own chunk is not in
 * the route's script list; `measureRoute` still marks any first-load chunk that contains
 * CodeMirror and keeps it out of the lesson budget, so the table shows when the editor leaks into
 * the first load through another import.
 *
 * The chunk list comes from `.next/app-build-manifest.json` when the build wrote one (webpack
 * builds), otherwise from the prerendered HTML in `.next/server/app` (Turbopack builds).
 *
 * The pure functions here are unit-tested (tests/unit/perf-budgets.test.ts); the Playwright
 * perf suite (tests/perf/budgets.spec.ts) applies them to the real `.next` after a build.
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

export const KIB = 1024;

/** The build output directory: `.next`, or `HOIST_DIST_DIR` (see next.config.ts). */
export const distDir = (root: string) => path.join(root, process.env.HOIST_DIST_DIR || ".next");

export const BUDGETS = {
  /** `/` first-load JavaScript, gzipped. */
  landingFirstLoadGzipBytes: 200 * KIB,
  /** `/lessons/[track]/[lesson]` first-load JavaScript, gzipped, without the editor chunk. */
  lessonFirstLoadGzipBytes: 300 * KIB,
  /**
   * 1,680 searchable documents (874.5 KiB) after the 2026-10-15 curriculum expansion added 150
   * challenges, 10 projects and 11 glossary terms to the 1,509 documents of the Studio expansion;
   * loaded only when search opens. The budget leaves room for a few more content additions
   * before it has to be revisited (DECISIONS.md, "Curriculum expansion").
   */
  searchIndexBytes: 950 * KIB,
  /** `public/sandbox/runtime.js` on disk. */
  sandboxRuntimeBytes: 120 * KIB,
} as const;

/** Routes measured: app-build-manifest keys and prerendered HTML paths under `.next/server/app`. */
export const ROUTES = {
  landing: { key: "/page", html: "index.html", label: "/" },
  lesson: {
    key: "/lessons/[track]/[lesson]/page",
    html: path.join("lessons", "first-steps", "printing.html"),
    label: "/lessons/first-steps/printing",
  },
} as const;

export interface ChunkSize {
  /** Path under `.next/`, e.g. `static/chunks/abc.js`. */
  path: string;
  bytes: number;
  gzipBytes: number;
  /** The chunk contains CodeMirror (meant to load lazily; excluded from the lesson budget). */
  editor: boolean;
}

export interface RouteMeasure {
  route: string;
  chunks: ChunkSize[];
  /** Every first-load chunk, uncompressed. */
  totalBytes: number;
  /** Every first-load chunk, gzipped. */
  gzipBytes: number;
  /** Chunks that are not the editor, gzipped: the number the budget is on. */
  budgetGzipBytes: number;
}

export interface AppBuildManifest {
  pages: Record<string, string[]>;
}

/** `.next/app-build-manifest.json`, or null when the build did not write one. */
export function readAppBuildManifest(nextDir: string): AppBuildManifest | null {
  const file = path.join(nextDir, "app-build-manifest.json");
  if (!fs.existsSync(file)) return null;
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<AppBuildManifest>;
  return parsed.pages ? { pages: parsed.pages } : null;
}

/**
 * Script chunks a prerendered page loads: `<script src="/_next/static/...">` (not `nomodule`)
 * and `<link rel="preload" as="script" href="/_next/static/...">`, as `.next`-relative paths,
 * without duplicates.
 */
export function chunksFromHtml(html: string): string[] {
  const found: string[] = [];
  for (const m of html.matchAll(/<script\b[^>]*>/gi)) {
    const tag = m[0];
    if (/\snomodule\b/i.test(tag)) continue;
    const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1];
    if (src) found.push(src);
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\srel="preload"/i.test(tag) || !/\sas="script"/i.test(tag)) continue;
    const href = /\shref="([^"]+)"/i.exec(tag)?.[1];
    if (href) found.push(href);
  }
  const chunks = found
    .filter((src) => src.startsWith("/_next/static/") && /\.js(\?|$)/.test(src))
    .map((src) => src.replace(/^\/_next\//, "").replace(/\?.*$/, ""));
  return [...new Set(chunks)];
}

/** CodeMirror leaves these class names in any chunk that bundles it. */
export function isEditorChunk(source: string): boolean {
  return /cm-editor|cm-content|@codemirror\//.test(source);
}

function measureChunk(nextDir: string, chunkPath: string): ChunkSize {
  const source = fs.readFileSync(path.join(nextDir, chunkPath));
  return {
    path: chunkPath.replace(/\\/g, "/"),
    bytes: source.byteLength,
    gzipBytes: gzipSync(source, { level: 6 }).byteLength,
    editor: isEditorChunk(source.toString("utf8")),
  };
}

/**
 * First-load JavaScript of one route: from the app build manifest when it lists the route,
 * otherwise from the prerendered HTML. Throws when neither exists (no build).
 */
export function measureRoute(
  nextDir: string,
  route: { key: string; html: string; label: string },
): RouteMeasure {
  const manifest = readAppBuildManifest(nextDir);
  let chunks = manifest?.pages[route.key]?.filter((p) => p.endsWith(".js"));
  if (!chunks || chunks.length === 0) {
    const htmlFile = path.join(nextDir, "server", "app", route.html);
    if (!fs.existsSync(htmlFile)) {
      throw new Error(
        `no build output for ${route.label}: neither app-build-manifest.json nor ${htmlFile}. Run npm run build first.`,
      );
    }
    chunks = chunksFromHtml(fs.readFileSync(htmlFile, "utf8"));
  }
  const sizes = [...new Set(chunks)].map((c) => measureChunk(nextDir, c));
  return {
    route: route.label,
    chunks: sizes,
    totalBytes: sizes.reduce((n, c) => n + c.bytes, 0),
    gzipBytes: sizes.reduce((n, c) => n + c.gzipBytes, 0),
    budgetGzipBytes: sizes.filter((c) => !c.editor).reduce((n, c) => n + c.gzipBytes, 0),
  };
}

export function fileBytes(file: string): number {
  return fs.statSync(file).size;
}

export const kib = (bytes: number) => `${(bytes / KIB).toFixed(1)} KiB`;

export interface BudgetRow {
  name: string;
  bytes: number;
  budget: number;
  detail?: string;
}

export const overBudget = (rows: readonly BudgetRow[]) => rows.filter((r) => r.bytes > r.budget);

function describe(m: RouteMeasure): string {
  const editor = m.chunks.filter((c) => c.editor);
  return (
    `${m.chunks.length} chunks, ${kib(m.totalBytes)} uncompressed` +
    (editor.length
      ? `; ${editor.length} editor chunk(s) of ${kib(editor.reduce((n, c) => n + c.gzipBytes, 0))} gzipped excluded`
      : "")
  );
}

/** Every budget row for a project root (throws without a build). */
export function measureAll(root: string): BudgetRow[] {
  const nextDir = distDir(root);
  const landing = measureRoute(nextDir, ROUTES.landing);
  const lesson = measureRoute(nextDir, ROUTES.lesson);
  return [
    {
      name: `${landing.route} first-load JS (gzipped)`,
      bytes: landing.budgetGzipBytes,
      budget: BUDGETS.landingFirstLoadGzipBytes,
      detail: describe(landing),
    },
    {
      name: `${lesson.route} first-load JS (gzipped, editor aside)`,
      bytes: lesson.budgetGzipBytes,
      budget: BUDGETS.lessonFirstLoadGzipBytes,
      detail: describe(lesson),
    },
    {
      name: "public/search-index.json",
      bytes: fileBytes(path.join(root, "public", "search-index.json")),
      budget: BUDGETS.searchIndexBytes,
    },
    {
      name: "public/sandbox/runtime.js",
      bytes: fileBytes(path.join(root, "public", "sandbox", "runtime.js")),
      budget: BUDGETS.sandboxRuntimeBytes,
    },
  ];
}

export function formatTable(rows: readonly BudgetRow[]): string {
  const width = Math.max(...rows.map((r) => r.name.length));
  return rows
    .map(
      (r) =>
        `${r.name.padEnd(width)}  ${kib(r.bytes).padStart(10)} / ${kib(r.budget).padStart(9)}  ${
          r.bytes > r.budget ? "OVER" : "ok"
        }${r.detail ? `  (${r.detail})` : ""}`,
    )
    .join("\n");
}

/** The route's chunks, largest first, for the `--chunks` listing. */
export function formatChunks(m: RouteMeasure): string {
  return [...m.chunks]
    .sort((a, b) => b.gzipBytes - a.gzipBytes)
    .map(
      (c) =>
        `  ${kib(c.gzipBytes).padStart(10)} gz  ${kib(c.bytes).padStart(10)} raw  ${c.path}${
          c.editor ? "  (editor)" : ""
        }`,
    )
    .join("\n");
}

function main() {
  const root = process.cwd();
  const rows = measureAll(root);
  console.log(formatTable(rows));
  if (process.argv.includes("--chunks")) {
    for (const route of [ROUTES.landing, ROUTES.lesson]) {
      const m = measureRoute(distDir(root), route);
      console.log(`\n${m.route}: ${kib(m.gzipBytes)} gzipped in ${m.chunks.length} chunks`);
      console.log(formatChunks(m));
    }
  }
  const over = overBudget(rows);
  if (over.length > 0) {
    console.error(`\n${over.length} budget(s) exceeded.`);
    process.exit(1);
  }
}

if (process.argv[1] && /perf-budgets\.ts$/.test(process.argv[1])) main();
