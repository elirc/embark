/**
 * Performance budgets over the production build output (milestone 12, SPEC 8 and 10).
 *
 *   npm run build && npm run perf:budgets        # prints a table, exit 1 when over
 *
 * Budgets (DECISIONS.md, milestone 12 and the fourth Studio expansion):
 *
 * | What                                                  | Budget              |
 * | ----------------------------------------------------- | ------------------- |
 * | Landing page first-load JavaScript                    | 200 KiB (gzipped)   |
 * | Lesson page first-load JavaScript, editor chunk aside | 300 KiB (gzipped)   |
 * | Search index (public/search-index.json)               | 1,075 KiB (on disk) |
 * | Handbook search index (public/handbook-index.json)    | 1,350 KiB (on disk) |
 * | Sandbox runtime (public/sandbox/runtime.js)           | 120 KiB (on disk)   |
 * | Chunks under `<distDir>/static/chunks` without the V8 | 0                   |
 * | compile hint (scripts/compile-hints.ts, `postbuild`)  |                     |
 *
 * The compile-hint row exists because a plain `next build` (no `postbuild`) ships every chunk
 * without `//# allFunctionsCalledOnLoad`: measured on 2026-10-16, 0 of 107 chunks hinted cost the
 * lesson page about 380 ms of blocking time and 10 to 17 Lighthouse points, which looked exactly
 * like a code regression (DECISIONS.md, "UI and performance pass").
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
 * The second half of the file holds what the timing checks share (scripts/lighthouse.ts,
 * tests/perf/editor-tti.spec.ts, scripts/perf.ts): the median, the verdict of a timing budget with
 * or without a baseline build (`judgeBudget`), and a description of the machine the numbers were
 * taken on (`machineInfo`).
 *
 * The pure functions here are unit-tested (tests/unit/perf-budgets.test.ts); the Playwright
 * perf suite (tests/perf/budgets.spec.ts) applies them to the real `.next` after a build.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { missingCompileHints } from "./compile-hints";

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
   * loaded only when search opens. Raised from 950 KiB on 2026-10-17 when the 198 handbook pages
   * joined the palette (title, section and summary only): 1,878 documents, 1,000.4 KiB (243 KiB
   * gzipped). Even without their summaries the pages did not fit under 950 KiB.
   */
  searchIndexBytes: 1075 * KIB,
  /**
   * The handbook's own index (lib/handbook/search-build.ts): every H2 section of 199 pages,
   * 2,493 documents, 1,175.8 KiB (330 KiB gzipped) on 2026-10-17 with 20-word excerpts; loaded
   * the first time someone searches the handbook. Over budget, shorten the excerpts
   * (HANDBOOK_EXCERPT_WORDS) rather than dropping sections.
   */
  handbookIndexBytes: 1350 * KIB,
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
  /** The measured value: bytes, or a count when `unit` is "chunks". */
  bytes: number;
  budget: number;
  detail?: string;
  /** What `bytes` and `budget` count (default "bytes", shown in KiB). */
  unit?: "bytes" | "chunks";
}

/** How many entries of a list to name in a table row before "and N more". */
const LIST_LIMIT = 5;

/**
 * The compile-hint budget: every `.js` chunk under `<nextDir>/static/chunks` starts with V8's
 * `//# allFunctionsCalledOnLoad` (scripts/compile-hints.ts). A build without chunks counts as
 * missing the hint (nothing a browser could load was hinted).
 */
export function compileHintRow(nextDir: string): BudgetRow {
  const chunksDir = path.join(nextDir, "static", "chunks");
  const { total, missing } = missingCompileHints(chunksDir);
  const names = missing.map((f) => path.relative(nextDir, f).replace(/\\/g, "/"));
  const listed =
    names.slice(0, LIST_LIMIT).join(", ") +
    (names.length > LIST_LIMIT ? ` and ${names.length - LIST_LIMIT} more` : "");
  return {
    name: "chunks without the V8 compile hint",
    bytes: total === 0 ? 1 : missing.length,
    budget: 0,
    unit: "chunks",
    detail:
      total === 0
        ? `no chunks in ${chunksDir}`
        : missing.length === 0
          ? `all ${total} chunks hinted`
          : `${missing.length} of ${total} without the hint: ${listed}; run \`npm run build\` (postbuild) or \`npx tsx scripts/compile-hints.ts\` with HOIST_DIST_DIR set`,
  };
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
      name: "public/handbook-index.json",
      bytes: fileBytes(path.join(root, "public", "handbook-index.json")),
      budget: BUDGETS.handbookIndexBytes,
    },
    {
      name: "public/sandbox/runtime.js",
      bytes: fileBytes(path.join(root, "public", "sandbox", "runtime.js")),
      budget: BUDGETS.sandboxRuntimeBytes,
    },
    compileHintRow(nextDir),
  ];
}

const formatValue = (r: BudgetRow, value: number) =>
  r.unit === "chunks" ? `${value} chunk${value === 1 ? "" : "s"}` : kib(value);

export function formatTable(rows: readonly BudgetRow[]): string {
  const width = Math.max(...rows.map((r) => r.name.length));
  return rows
    .map(
      (r) =>
        `${r.name.padEnd(width)}  ${formatValue(r, r.bytes).padStart(10)} / ${formatValue(r, r.budget).padStart(9)}  ${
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

// ---------------------------------------------------------------------------------------------
// Timing budgets: medians, the verdict against a baseline build, the machine (UI and performance
// pass, 2026-10-17). A day of "regressions" on 2026-10-15 turned out to be the machine (battery,
// OneDrive, Defender, a compiling dev server; Lighthouse benchmarkIndex 900 to 1,060 against
// 1,017 to 1,640 later), so every timing result now carries its runs, the machine and, with
// `npm run perf -- --baseline <distDir>`, a reference build measured in alternation.
// ---------------------------------------------------------------------------------------------

/** How much worse than the baseline a candidate may be and still count as "no regression". */
export const BASELINE_TOLERANCE = 0.1;

/** Median of the values (mean of the middle two for an even count; NaN when empty). */
export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface BudgetJudgement {
  ok: boolean;
  /**
   * Without a baseline: "met" or "missed". With one: "met", "no regression" (the candidate misses
   * the budget, the baseline misses it too and the candidate is within the tolerance of it) or
   * "regression" (anything else that misses).
   */
  status: "met" | "missed" | "no regression" | "regression";
  candidate: number;
  baseline?: number;
  budget: number;
  /** (candidate - baseline) / baseline, when a baseline was measured. */
  delta?: number;
  message: string;
}

export interface BudgetInput {
  name: string;
  candidate: number;
  /** The baseline build's value on the same machine, measured in alternation, if any. */
  baseline?: number;
  budget: number;
  /** "lower" for times (ms), "higher" for scores. */
  better: "lower" | "higher";
  /** Appended to every number in the message, e.g. " ms"; "" for scores. */
  unit: string;
  tolerance?: number;
}

const pct = (delta: number) => `${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(1)}%`;

/**
 * The verdict of one timing budget. Without a baseline the budget is absolute. With a baseline
 * the budget still decides when the candidate meets it; when the candidate misses it, a baseline
 * that misses it too on the same machine and a candidate within `tolerance` (10%) of that
 * baseline mean the machine is slower than the budget assumes: "no regression", said so in the
 * message, and `ok`. A candidate that misses while the baseline meets, or that is more than the
 * tolerance worse than a baseline that misses, is a regression.
 */
export function judgeBudget(input: BudgetInput): BudgetJudgement {
  const { name, candidate, baseline, budget, better, unit } = input;
  const tolerance = input.tolerance ?? BASELINE_TOLERANCE;
  const v = (x: number) => `${Math.round(x)}${unit}`;
  const op = better === "lower" ? "<=" : ">=";
  const meets = (x: number) => (better === "lower" ? x <= budget : x >= budget);
  const budgetText = `budget ${op} ${v(budget)}`;

  if (baseline === undefined || !Number.isFinite(baseline)) {
    const ok = meets(candidate);
    return {
      ok,
      status: ok ? "met" : "missed",
      candidate,
      budget,
      message: `${name}: ${v(candidate)} (${budgetText}): ${ok ? "met" : "MISSED"}`,
    };
  }

  const delta = baseline === 0 ? 0 : (candidate - baseline) / baseline;
  const withinTolerance =
    better === "lower"
      ? candidate <= baseline * (1 + tolerance)
      : candidate >= baseline * (1 - tolerance);
  const versus = `${v(candidate)} against the baseline's ${v(baseline)} (${pct(delta)})`;
  const tol = `${Math.round(tolerance * 100)}%`;
  const base = { candidate, baseline, budget, delta };

  if (meets(candidate)) {
    return {
      ...base,
      ok: true,
      status: "met",
      message:
        `${name}: ${versus}, ${budgetText}: met` +
        (withinTolerance
          ? ""
          : `; more than ${tol} worse than the baseline, though inside the budget`),
    };
  }
  if (!meets(baseline) && withinTolerance) {
    return {
      ...base,
      ok: true,
      status: "no regression",
      message:
        `${name}: ${versus} misses the ${budgetText}, but the baseline misses it too on this ` +
        `machine and the candidate is no more than ${tol} worse than it: no regression (the machine is slower ` +
        `than the budget assumes)`,
    };
  }
  return {
    ...base,
    ok: false,
    status: "regression",
    message: meets(baseline)
      ? `${name}: ${versus} misses the ${budgetText} while the baseline meets it: REGRESSION`
      : `${name}: ${versus} misses the ${budgetText}; the baseline misses it too, but the candidate is more than ${tol} worse: REGRESSION`,
  };
}

export interface MachineInfo {
  /** `os.cpus()[0].model`. */
  cpuModel: string;
  /** `os.cpus()[0].speed`: the nominal clock on Windows, not the current one. */
  cpuMHz: number;
  logicalCpus: number;
  platform: string;
  release: string;
  totalMemGiB: number;
  freeMemGiB: number;
  /** true on battery, false on mains, null when unknown (see `queryOnBattery`). */
  onBattery: boolean | null;
  /** Lighthouse's CPU benchmark (`lhr.environment.benchmarkIndex`) over every run, when known. */
  benchmarkIndex?: { min: number; max: number; values: number[] };
}

export function machineInfo(
  onBattery: boolean | null,
  benchmarkIndexes: readonly number[] = [],
): MachineInfo {
  const cpus = os.cpus();
  const gib = (bytes: number) => Math.round((bytes / 1024 ** 3) * 10) / 10;
  const values = benchmarkIndexes.filter((n) => Number.isFinite(n)).map((n) => Math.round(n));
  return {
    cpuModel: cpus[0]?.model.trim() ?? "unknown CPU",
    cpuMHz: cpus[0]?.speed ?? 0,
    logicalCpus: cpus.length,
    platform: process.platform,
    release: os.release(),
    totalMemGiB: gib(os.totalmem()),
    freeMemGiB: gib(os.freemem()),
    onBattery,
    ...(values.length > 0
      ? { benchmarkIndex: { min: Math.min(...values), max: Math.max(...values), values } }
      : {}),
  };
}

/** One line: CPU, clock, platform, memory, power, benchmarkIndex range. */
export function formatMachine(m: MachineInfo): string {
  const power =
    m.onBattery === null ? "power source unknown" : m.onBattery ? "ON BATTERY" : "on mains power";
  const bench = m.benchmarkIndex
    ? m.benchmarkIndex.min === m.benchmarkIndex.max
      ? `Lighthouse benchmarkIndex ${m.benchmarkIndex.min}`
      : `Lighthouse benchmarkIndex ${m.benchmarkIndex.min} to ${m.benchmarkIndex.max} (${m.benchmarkIndex.values.length} runs)`
    : "no Lighthouse benchmarkIndex yet";
  return (
    `machine: ${m.cpuModel}, ${m.logicalCpus} logical CPUs at ${m.cpuMHz} MHz (nominal), ` +
    `${m.platform} ${m.release}, ${m.freeMemGiB} of ${m.totalMemGiB} GiB free, ${power}, ${bench}`
  );
}

/** Run a command, resolve with its stdout ("" on error or timeout). */
function captureOutput(command: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve) => {
    let out = "";
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(command, args, { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    } catch {
      resolve("");
      return;
    }
    const timer = setTimeout(() => {
      child.kill();
      resolve("");
    }, timeoutMs);
    timer.unref();
    child.stdout?.on("data", (d: Buffer) => (out += d.toString()));
    child.on("error", () => {
      clearTimeout(timer);
      resolve("");
    });
    child.on("close", () => {
      clearTimeout(timer);
      resolve(out);
    });
  });
}

/**
 * Whether the machine runs on battery. Asynchronous because on Windows the only dependency-free
 * way is a PowerShell CIM query, which takes 10 to 20 s to start on a busy laptop: start it at the
 * beginning of a run and await it at the end. Linux reads /sys/class/power_supply, macOS asks
 * `pmset`. Resolves null when it cannot tell.
 */
export async function queryOnBattery(timeoutMs = 60_000): Promise<boolean | null> {
  if (process.platform === "win32") {
    const out = await captureOutput(
      "powershell",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$b = Get-CimInstance -ClassName Win32_Battery | Select-Object -First 1; " +
          "if ($b) { $b.BatteryStatus } else { 'none' }",
      ],
      timeoutMs,
    );
    const text = out.trim();
    // No battery at all: a desktop, so mains power.
    if (text === "none") return false;
    const status = Number.parseInt(text, 10);
    // Win32_Battery.BatteryStatus: 1 discharging, 4 low, 5 critical; the rest mean mains power.
    return Number.isNaN(status) ? null : [1, 4, 5].includes(status);
  }
  if (process.platform === "darwin") {
    const out = await captureOutput("pmset", ["-g", "batt"], timeoutMs);
    if (/Battery Power/.test(out)) return true;
    if (/AC Power/.test(out)) return false;
    return null;
  }
  try {
    const dir = "/sys/class/power_supply";
    const supplies = fs.readdirSync(dir);
    let sawBattery = false;
    for (const s of supplies) {
      const read = (f: string) => {
        try {
          return fs.readFileSync(path.join(dir, s, f), "utf8").trim();
        } catch {
          return "";
        }
      };
      const type = read("type");
      if (type === "Mains" && read("online") === "1") return false;
      if (type === "Battery") {
        sawBattery = true;
        if (read("status") === "Discharging") return true;
      }
    }
    return sawBattery ? null : false;
  } catch {
    return null;
  }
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
