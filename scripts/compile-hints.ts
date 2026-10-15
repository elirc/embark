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
 * Idempotent: a chunk that already starts with the hint is left alone, so running it twice (or on
 * a `--skip-build` perf run) changes nothing. No source maps are emitted for browser chunks
 * (Next's default), so the extra first line shifts nothing. `--check` only reports chunks without
 * the hint and exits 1 when there are any.
 *
 * DECISIONS.md, "Milestone 12 — performance round 2".
 */
import fs from "node:fs";
import path from "node:path";
import { distDir } from "./perf-budgets";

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

function main() {
  const chunksDir = path.join(distDir(process.cwd()), "static", "chunks");
  if (process.argv.includes("--check")) {
    const missing = listChunks(chunksDir).filter(
      (file) => !hasCompileHint(fs.readFileSync(file, "utf8")),
    );
    console.log(`compile hints: ${missing.length} chunk(s) without the hint in ${chunksDir}`);
    process.exit(missing.length > 0 ? 1 : 0);
  }
  const { total, changed } = addCompileHints(chunksDir);
  console.log(`compile hints: ${changed} of ${total} chunk(s) in ${chunksDir} updated`);
}

if (process.argv[1] && /compile-hints\.ts$/.test(process.argv[1])) main();
