/**
 * Milestone 12, performance round 2: V8 compile hints for the browser chunks.
 *
 *   npm run build            # runs this afterwards (`postbuild`)
 *   npx tsx scripts/compile-hints.ts [--check]
 *
 * Every JavaScript chunk under `<distDir>/static/chunks` gets the magic comment
 * `//# allFunctionsCalledOnLoad` as its first line. Chromium (136 and later) then compiles every
 * function of that script eagerly while it streams the script in, on a background thread, instead
 * of compiling each function lazily on the main thread the first time it is called. Turbopack wraps
 * every module in a factory function that runs once, when the module is first required, so without
 * the hint each module's code is compiled on the main thread during hydration, in the middle of
 * the page's longest tasks (measured: about a third of the main-thread scripting time of the
 * lesson page at 4x CPU). Browsers that do not know the comment ignore it (it is a comment).
 *
 * Idempotent: a chunk that already starts with the hint is left alone, so running it twice
 * changes nothing. No source maps are emitted for browser chunks (Next's default), so the extra
 * first line shifts nothing.
 *
 * `--check` changes nothing: it lists every chunk without the hint and exits 1 when there is one
 * (or when there are no chunks at all). The same check is a budget in scripts/perf-budgets.ts
 * (`npm run perf:budgets`, CI, `npm run perf`), because a plain `next build` skips `postbuild` and
 * ships every chunk unhinted (0 of 107 on 2026-10-16: about 380 ms more blocking time and 10 to 17
 * Lighthouse points less on the lesson page, indistinguishable from a code regression;
 * DECISIONS.md, "UI and performance pass"). Deploys use `npm run build`; a one-off build made for
 * a measurement runs this script afterwards with the same HOIST_DIST_DIR.
 *
 * DECISIONS.md, "Milestone 12 — performance round 2".
 */
import fs from "node:fs";
import path from "node:path";

export const COMPILE_HINT = "//# allFunctionsCalledOnLoad";

/** The chunk source with the compile hint as its first line (unchanged if already there). */
export function withCompileHint(source: string): string {
  return hasCompileHint(source) ? source : `${COMPILE_HINT}\n${source}`;
}

export function hasCompileHint(source: string): boolean {
  return source.startsWith(`${COMPILE_HINT}\n`);
}

/** Every `.js` file under `dir`, recursively (empty when `dir` does not exist). */
export function listChunks(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listChunks(full));
    else if (entry.isFile() && entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

/** Every chunk under `chunksDir` whose first line is not the hint (full paths), and the total. */
export function missingCompileHints(chunksDir: string): { total: number; missing: string[] } {
  const chunks = listChunks(chunksDir);
  const missing = chunks.filter((file) => !hasCompileHint(fs.readFileSync(file, "utf8")));
  return { total: chunks.length, missing };
}

/** Add the hint to every chunk under `chunksDir`; returns how many files changed. */
export function addCompileHints(chunksDir: string): { total: number; changed: number } {
  const chunks = listChunks(chunksDir);
  let changed = 0;
  for (const file of chunks) {
    const source = fs.readFileSync(file, "utf8");
    const hinted = withCompileHint(source);
    if (hinted !== source) {
      fs.writeFileSync(file, hinted);
      changed++;
    }
  }
  return { total: chunks.length, changed };
}

/**
 * The `--check` report for a build directory: `ok` and the lines to print. Fails on any chunk
 * without the hint and on a build without chunks.
 */
export function checkCompileHints(nextDir: string): { ok: boolean; lines: string[] } {
  const chunksDir = path.join(nextDir, "static", "chunks");
  const { total, missing } = missingCompileHints(chunksDir);
  if (total === 0) {
    return { ok: false, lines: [`compile hints: no chunks in ${chunksDir}; build first.`] };
  }
  if (missing.length === 0) {
    return { ok: true, lines: [`compile hints: all ${total} chunk(s) in ${chunksDir} are hinted`] };
  }
  return {
    ok: false,
    lines: [
      `compile hints: ${missing.length} of ${total} chunk(s) in ${chunksDir} without the hint:`,
      ...missing.map((file) => `  ${path.relative(nextDir, file).replace(/\\/g, "/")}`),
      "Deploy with `npm run build` (postbuild adds the hint); after a one-off build run",
      "`npx tsx scripts/compile-hints.ts` with the same HOIST_DIST_DIR.",
    ],
  };
}

/**
 * The build output directory, as `distDir` in scripts/perf-budgets.ts (repeated so that this
 * module, which perf-budgets imports, imports nothing back).
 */
const buildDir = (root: string) => path.join(root, process.env.HOIST_DIST_DIR || ".next");

function main() {
  const nextDir = buildDir(process.cwd());
  if (process.argv.includes("--check")) {
    const { ok, lines } = checkCompileHints(nextDir);
    (ok ? console.log : console.error)(lines.join("\n"));
    process.exit(ok ? 0 : 1);
  }
  const chunksDir = path.join(nextDir, "static", "chunks");
  const { total, changed } = addCompileHints(chunksDir);
  console.log(`compile hints: ${changed} of ${total} chunk(s) in ${chunksDir} updated`);
}

if (process.argv[1] && /compile-hints\.ts$/.test(process.argv[1])) main();
