/**
 * `npm run perf` (milestone 12): the whole performance check, end to end.
 *
 *   1. `npm run build` (skip with `--skip-build` when the build is fresh); `postbuild` adds the
 *      V8 compile hints (scripts/compile-hints.ts)
 *   2. size budgets over the build output, compile hints included (scripts/perf-budgets.ts)
 *   3. start `next start -p 3101` (`--port`) with its own database file; with
 *      `--baseline <distDir>` also a reference build on :3102 (`--baseline-port`)
 *   4. the Playwright perf suite (tests/perf: editor time-to-interactive, budgets)
 *   5. Lighthouse on the landing and a lesson page (scripts/lighthouse.ts)
 *   6. stop the servers, print the summary, exit 1 if any step failed
 *
 * Usage:
 *   npm run perf
 *   npm run perf -- --skip-build --port 3101 --runs 3
 *   HOIST_DIST_DIR=.next/perf npm run perf -- --skip-build --baseline .next/e2e
 *
 * `--runs <n>` (default 3): runs per page for Lighthouse and the editor suite; budgets are on the
 * median. Every result carries its runs and the machine: CPU model and nominal clock, platform,
 * memory, battery or mains, and Lighthouse's benchmarkIndex range (UI and performance pass: a day
 * of "regressions" was the machine). The summary goes to `.lighthouse/summary.json`.
 *
 * `--baseline <distDir>`: a reference build (for example the 2026-10-02 round-2 build) served on a
 * second port and measured in alternation with the candidate, run by run, by Lighthouse and the
 * editor suite. Timing budgets are then judged against it (`judgeBudget` in
 * scripts/perf-budgets.ts): a candidate that misses a budget the baseline misses too, within 10%
 * of the baseline, is "no regression", said so; without a baseline the budgets are absolute.
 *
 * Both ports must be free: the script stops before building when anything answers or listens on
 * them, so it never measures a server it did not start. Cross-platform: the servers are children
 * of this Node process and are stopped with `taskkill /T` on Windows and SIGTERM elsewhere.
 * Nothing here touches the dev server on :3000 or the other project's :3100.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { missingCompileHints } from "./compile-hints";
import { DEFAULT_RUNS, REPORT_DIR, SUMMARY_FILE, type PerfSummary } from "./lighthouse";
import { formatMachine, machineInfo, queryOnBattery, type BudgetJudgement } from "./perf-budgets";

const ROOT = process.cwd();

function argValue(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

function intArg(name: string, fallback: number, min: number): number {
  const raw = argValue(name, String(fallback));
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min) {
    console.error(`perf: ${name} takes a whole number of at least ${min} (got "${raw}").`);
    process.exit(1);
  }
  return n;
}

const PORT = intArg("--port", 3101, 1);
const BASELINE_PORT = intArg("--baseline-port", 3102, 1);
const RUNS = intArg("--runs", DEFAULT_RUNS, 1);
const BASE = `http://localhost:${PORT}`;
const BASELINE_BASE = `http://localhost:${BASELINE_PORT}`;
/** Relative to the project, forward slashes: what next.config.ts `distDir` expects. */
const asDistDir = (dir: string) => path.relative(ROOT, path.resolve(ROOT, dir)).replace(/\\/g, "/");
const CANDIDATE_DIST = asDistDir(process.env.HOIST_DIST_DIR || ".next");
const BASELINE_ARG = argValue("--baseline", "");
const BASELINE_DIST = BASELINE_ARG ? asDistDir(BASELINE_ARG) : "";
const EDITOR_TTI_DIR = path.join(REPORT_DIR, "editor-tti");

/** Run a command to completion with inherited output; returns its exit code. */
function run(
  command: string,
  args: string[],
  env: Record<string, string | undefined> = {},
): number {
  console.log(`\n> ${command} ${args.join(" ")}\n`);
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...env },
  });
  return result.status ?? 1;
}

function killTree(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

async function waitForServer(url: string, timeoutMs: number, child: ChildProcess) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`the server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} did not answer within ${timeoutMs / 1000} s`);
}

/** True when something already answers HTTP on the URL (a stale server would be measured). */
async function portAnswers(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(3000),
      headers: { connection: "close" },
    });
    await response.body?.cancel();
    return true;
  } catch {
    return false;
  }
}

/** True when the port cannot be bound (something listens on it without answering HTTP). */
function portBound(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(true));
    server.listen(port, () => server.close(() => resolve(false)));
  });
}

/** Why the port is not usable, or null when it is free. */
async function portProblem(port: number): Promise<string | null> {
  if (await portAnswers(`http://localhost:${port}/`)) return "something already answers HTTP on it";
  if (await portBound(port)) return "another process is listening on it";
  return null;
}

function startServer(label: string, port: number, distDir: string, dbPath: string): ChildProcess {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  console.log(`\n> HOIST_DIST_DIR=${distDir} next start -p ${port}   (${label})\n`);
  return spawn(process.execPath, [nextBin, "start", "-p", String(port)], {
    cwd: ROOT,
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOIST_DIST_DIR: distDir,
      // Keep perf runs out of the development database (and the two servers out of each other's).
      HOIST_DB_PATH: dbPath,
    },
  });
}

function hintStatus(distDir: string): string {
  const { total, missing } = missingCompileHints(path.join(ROOT, distDir, "static", "chunks"));
  return total === 0
    ? `${distDir}: no chunks`
    : `${distDir}: ${total - missing.length} of ${total} chunks carry the V8 compile hint`;
}

interface EditorTtiRecord {
  page: string;
  profile: string;
  asserted: boolean;
  candidate: { editorMedianMs: number; samples: { editorAt: number }[] };
  baseline?: { editorMedianMs: number; samples: { editorAt: number }[] };
  verdict?: BudgetJudgement;
}

function readEditorTti(): EditorTtiRecord[] {
  if (!fs.existsSync(EDITOR_TTI_DIR)) return [];
  return fs
    .readdirSync(EDITOR_TTI_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map(
      (f) => JSON.parse(fs.readFileSync(path.join(EDITOR_TTI_DIR, f), "utf8")) as EditorTtiRecord,
    );
}

const ms = (n: number) => `${Math.round(n)} ms`;
const runsOf = (s: { editorAt: number }[]) => s.map((x) => Math.round(x.editorAt)).join(", ");

/** The closing summary lines (machine, Lighthouse medians, editor medians, baseline deltas). */
function summaryLines(
  summary: PerfSummary | null,
  tti: EditorTtiRecord[],
  battery: boolean | null,
) {
  const lines: string[] = [];
  const machine = summary?.machine ?? machineInfo(battery, []);
  lines.push(formatMachine({ ...machine, onBattery: battery ?? machine.onBattery }));
  lines.push(
    `runs per page: ${RUNS}; candidate ${CANDIDATE_DIST} on ${BASE}` +
      (BASELINE_DIST ? `; baseline ${BASELINE_DIST} on ${BASELINE_BASE}, alternating` : ""),
  );
  for (const p of summary?.lighthouse ?? []) {
    const c = p.candidate;
    let line =
      `Lighthouse ${p.page}: performance ${c.median.performance} (${c.runs.map((r) => r.performance).join(", ")}), ` +
      `accessibility ${c.median.accessibility}, TBT ${c.median.tbtMs} ms`;
    if (p.baseline) {
      const b = p.baseline;
      const d = c.median.performance - b.median.performance;
      line +=
        ` | baseline performance ${b.median.performance} (${b.runs.map((r) => r.performance).join(", ")}), ` +
        `TBT ${b.median.tbtMs} ms | difference ${d >= 0 ? "+" : ""}${d} points, ` +
        `${c.median.tbtMs - b.median.tbtMs >= 0 ? "+" : ""}${c.median.tbtMs - b.median.tbtMs} ms TBT`;
    }
    lines.push(line);
    for (const v of p.verdicts) lines.push(`  ${v.ok ? "ok  " : "FAIL"} ${v.message}`);
  }
  for (const t of tti) {
    let line = `editor TTI ${t.page} (${t.profile}${t.asserted || t.profile.includes("informative") ? "" : ", informative"}): ${ms(
      t.candidate.editorMedianMs,
    )} (${runsOf(t.candidate.samples)})`;
    if (t.baseline) {
      const d = t.candidate.editorMedianMs - t.baseline.editorMedianMs;
      line +=
        ` | baseline ${ms(t.baseline.editorMedianMs)} (${runsOf(t.baseline.samples)})` +
        ` | difference ${d >= 0 ? "+" : ""}${ms(d)} (${d >= 0 ? "+" : ""}${((d / t.baseline.editorMedianMs) * 100).toFixed(1)}%)`;
    }
    lines.push(line);
    if (t.verdict) lines.push(`  ${t.verdict.ok ? "ok  " : "FAIL"} ${t.verdict.message}`);
  }
  return lines;
}

async function main() {
  const failures: string[] = [];

  if (BASELINE_DIST) {
    if (!fs.existsSync(path.join(ROOT, BASELINE_DIST, "BUILD_ID"))) {
      console.error(
        `perf: --baseline ${BASELINE_ARG}: no production build there (no BUILD_ID). Build one with ` +
          `HOIST_DIST_DIR=${BASELINE_DIST} npm run build, or point at an existing build directory.`,
      );
      process.exit(1);
    }
    if (BASELINE_DIST === CANDIDATE_DIST) {
      console.error(`perf: --baseline ${BASELINE_ARG} is the candidate build itself.`);
      process.exit(1);
    }
    if (BASELINE_PORT === PORT) {
      console.error(`perf: --baseline-port must differ from --port (both ${PORT}).`);
      process.exit(1);
    }
  }

  // Fail fast, before a build: a port in use would mean measuring a server this run did not start.
  for (const [port, flag] of [
    [PORT, "--port"],
    ...(BASELINE_DIST ? [[BASELINE_PORT, "--baseline-port"] as const] : []),
  ] as const) {
    const problem = await portProblem(port);
    if (problem) {
      console.error(
        `perf: port ${port} is taken (${problem}). Stop whatever holds it, or choose another ` +
          `port with ${flag} <n>. Nothing was built or measured.`,
      );
      // Not process.exit(): on Windows, exiting while the probe socket closes trips a libuv
      // assertion (exit code 127 instead of 1).
      process.exitCode = 1;
      return;
    }
  }

  // The PowerShell battery query takes 10 to 20 s on a busy Windows laptop: start it now, read it
  // at the end.
  const battery = queryOnBattery();
  console.log(formatMachine(machineInfo(null)).replace(", power source unknown", ""));
  if (RUNS < 3) console.warn(`perf: ${RUNS} run(s) per page; the budgets assume a median of 3.`);

  if (!process.argv.includes("--skip-build")) {
    if (run("npm", ["run", "build"]) !== 0) {
      console.error("\nnpm run build failed; nothing to measure.");
      process.exit(1);
    }
  }

  // Size budgets, including "every chunk carries the V8 compile hint": a plain `next build`
  // (no `postbuild`) fails here instead of measuring 10 to 17 Lighthouse points low. Nothing adds
  // the hints silently any more, so the build measured is the build that would ship.
  if (run("npx", ["tsx", "scripts/perf-budgets.ts"], { HOIST_DIST_DIR: CANDIDATE_DIST }) !== 0) {
    failures.push("size budgets");
  }
  console.log(`\ncompile hints: ${hintStatus(CANDIDATE_DIST)}`);
  if (BASELINE_DIST) {
    const status = hintStatus(BASELINE_DIST);
    const { missing } = missingCompileHints(path.join(ROOT, BASELINE_DIST, "static", "chunks"));
    console.log(
      `compile hints: ${status}${missing.length > 0 ? " (the comparison is skewed: the baseline lacks hints)" : ""}`,
    );
  }

  fs.rmSync(EDITOR_TTI_DIR, { recursive: true, force: true });

  const servers = [
    startServer("candidate", PORT, CANDIDATE_DIST, process.env.HOIST_DB_PATH ?? "data/perf.db"),
  ];
  if (BASELINE_DIST) {
    servers.push(startServer("baseline", BASELINE_PORT, BASELINE_DIST, "data/perf-baseline.db"));
  }
  const stop = () => servers.forEach(killTree);
  process.on("exit", stop);
  process.on("SIGINT", () => {
    stop();
    process.exit(130);
  });

  try {
    await Promise.all([
      waitForServer(`${BASE}/`, 120_000, servers[0]!),
      ...(BASELINE_DIST ? [waitForServer(`${BASELINE_BASE}/`, 120_000, servers[1]!)] : []),
    ]);

    const env = {
      PLAYWRIGHT_BASE_URL: BASE,
      HOIST_DIST_DIR: CANDIDATE_DIST,
      HOIST_PERF_RUNS: String(RUNS),
      HOIST_PERF_BASELINE_URL: BASELINE_DIST ? BASELINE_BASE : undefined,
    };
    if (run("npx", ["playwright", "test", "-c", "tests/perf/playwright.config.ts"], env) !== 0) {
      failures.push("Playwright perf suite");
    }
    const lighthouseArgs = ["tsx", "scripts/lighthouse.ts", "--base", BASE, "--runs", String(RUNS)];
    if (BASELINE_DIST) lighthouseArgs.push("--baseline-base", BASELINE_BASE);
    if (run("npx", lighthouseArgs) !== 0) failures.push("Lighthouse budget");
  } finally {
    stop();
  }

  // One report: Lighthouse wrote the machine and its runs; add the editor suite's runs.
  const onBattery = await battery;
  let summary: PerfSummary | null = null;
  if (fs.existsSync(SUMMARY_FILE)) {
    summary = JSON.parse(fs.readFileSync(SUMMARY_FILE, "utf8")) as PerfSummary;
  }
  const tti = readEditorTti();
  if (summary) {
    summary.machine.onBattery = onBattery ?? summary.machine.onBattery;
    summary.editorTti = tti;
    fs.writeFileSync(SUMMARY_FILE, `${JSON.stringify(summary, null, 2)}\n`);
  }

  console.log("\nperf summary");
  for (const line of summaryLines(summary, tti, onBattery)) console.log(`  ${line}`);
  if (summary) console.log(`  report: ${SUMMARY_FILE}`);

  if (failures.length > 0) {
    console.error(`\nperf: failed: ${failures.join(", ")}`);
    process.exit(1);
  }
  console.log(
    `\nperf: every budget met${BASELINE_DIST ? " (timing budgets judged against the baseline)" : ""}.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
