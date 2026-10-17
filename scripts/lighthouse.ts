/**
 * Lighthouse budget (milestone 12, SPEC 10 Quality): performance >= 90 and accessibility >= 95 on
 * the landing page and a lesson page, against a PRODUCTION server.
 *
 *   npx tsx scripts/lighthouse.ts [--base http://localhost:3101] [--runs 3]
 *                                 [--baseline-base http://localhost:3102] [--no-assert]
 *
 * Uses the `lighthouse` package with the Chromium that Playwright installed (no extra download):
 * Playwright launches Chromium with a remote-debugging port and Lighthouse connects to it.
 * Default Lighthouse settings (mobile emulation, simulated slow 4G, 4x CPU) are kept so scores
 * compare with PageSpeed Insights.
 *
 * Every page is measured `--runs` times (default 3) and judged on the median. Each run records
 * every category score, total blocking time, LCP and Lighthouse's CPU benchmark
 * (`lhr.environment.benchmarkIndex`), so a slow machine shows in the result instead of passing for
 * a regression (UI and performance pass, 2026-10-17). With `--baseline-base` a second server (a
 * reference build, see `npm run perf -- --baseline <distDir>`) is measured in alternation, run by
 * run, and the performance budget is judged against it (`judgeBudget` in scripts/perf-budgets.ts);
 * accessibility does not depend on the machine and stays absolute.
 *
 * Output in `.lighthouse/` (git-ignored): `<page>-run<n>.html|json` (and `baseline-<page>-...`)
 * per run, and `summary.json` with the machine, every run and the verdicts; `npm run perf` adds
 * the editor time-to-interactive results to the same file.
 */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";
import {
  formatMachine,
  judgeBudget,
  machineInfo,
  median,
  queryOnBattery,
  type BudgetJudgement,
  type MachineInfo,
} from "./perf-budgets";

export const LIGHTHOUSE_BUDGET = { performance: 90, accessibility: 95 } as const;
export const LIGHTHOUSE_PAGES = ["/", "/lessons/first-steps/printing"] as const;
export const REPORT_DIR = ".lighthouse";
export const SUMMARY_FILE = path.join(REPORT_DIR, "summary.json");
export const DEFAULT_RUNS = 3;

export type TargetName = "candidate" | "baseline";

export interface RunScores {
  run: number;
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  /** Total blocking time, ms. */
  tbtMs: number;
  /** Largest contentful paint, ms. */
  lcpMs: number;
  /** `lhr.environment.benchmarkIndex`: Lighthouse's CPU benchmark of this machine, this run. */
  benchmarkIndex: number;
  /** Largest "opportunity" audits, best saving first. */
  opportunities: { id: string; title: string; savingsMs: number }[];
  report: { html: string; json: string };
}

export type Medians = Pick<
  RunScores,
  "performance" | "accessibility" | "bestPractices" | "seo" | "tbtMs" | "lcpMs" | "benchmarkIndex"
>;

export interface TargetResult {
  base: string;
  runs: RunScores[];
  median: Medians;
}

export interface PageResult {
  page: string;
  candidate: TargetResult;
  baseline?: TargetResult;
  verdicts: BudgetJudgement[];
}

export interface PerfSummary {
  generatedAt: string;
  machine: MachineInfo;
  runs: number;
  targets: { candidate: string; baseline?: string };
  lighthouse: PageResult[];
  /** Added by scripts/perf.ts from tests/perf/editor-tti.spec.ts. */
  editorTti?: unknown[];
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** An ephemeral TCP port the OS considers free right now. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

const slug = (url: string) =>
  new URL(url).pathname.replace(/^\/|\/$/g, "").replace(/[^a-z0-9]+/gi, "-") || "landing";

const SCORE_KEYS = [
  "performance",
  "accessibility",
  "bestPractices",
  "seo",
  "tbtMs",
  "lcpMs",
  "benchmarkIndex",
] as const;

export function medians(runs: readonly RunScores[]): Medians {
  const out = {} as Medians;
  for (const key of SCORE_KEYS) out[key] = Math.round(median(runs.map((r) => r[key])));
  return out;
}

/** The order of the targets in run `i` (0-based): alternate which one goes first. */
export function runOrder<T>(targets: readonly T[], i: number): T[] {
  return i % 2 === 0 ? [...targets] : [...targets].reverse();
}

/**
 * Lighthouse `runs` times on every page of every target, alternating the targets run by run so a
 * machine that slows down or speeds up during the measurement affects both the same way.
 */
export async function runLighthouse(
  targets: readonly { name: TargetName; base: string }[],
  pages: readonly string[],
  runs: number,
): Promise<Map<string, Map<TargetName, RunScores[]>>> {
  const { default: lighthouse } = await import("lighthouse");
  const port = await freePort();
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
  const results = new Map<string, Map<TargetName, RunScores[]>>();
  for (const page of pages) results.set(page, new Map(targets.map((t) => [t.name, []])));
  try {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
    // Reports of earlier runs would sit next to these with the same names otherwise.
    for (const f of fs.readdirSync(REPORT_DIR)) {
      if (/\.(html|json)$/.test(f)) fs.rmSync(path.join(REPORT_DIR, f), { force: true });
    }
    for (let i = 0; i < runs; i++) {
      for (const page of pages) {
        for (const target of runOrder(targets, i)) {
          const url = new URL(page, target.base).toString();
          const result = await lighthouse(url, {
            port,
            output: ["html", "json"],
            logLevel: "error",
            onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
          });
          if (!result) throw new Error(`Lighthouse returned nothing for ${url}`);
          const { lhr } = result;
          const [html, json] = result.report as [string, string];
          const name = `${target.name === "baseline" ? "baseline-" : ""}${slug(url)}-run${i + 1}`;
          const report = {
            html: path.join(REPORT_DIR, `${name}.html`),
            json: path.join(REPORT_DIR, `${name}.json`),
          };
          fs.writeFileSync(report.html, html);
          fs.writeFileSync(report.json, json);
          const score = (id: string) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
          const numeric = (id: string) => Math.round(lhr.audits[id]?.numericValue ?? Number.NaN);
          const opportunities = Object.values(lhr.audits)
            .filter(
              (a) =>
                a.details?.type === "opportunity" &&
                typeof a.details.overallSavingsMs === "number" &&
                a.details.overallSavingsMs > 0 &&
                (a.score ?? 1) < 1,
            )
            .map((a) => ({
              id: a.id,
              title: a.title,
              savingsMs: Math.round((a.details as { overallSavingsMs: number }).overallSavingsMs),
            }))
            .sort((a, b) => b.savingsMs - a.savingsMs);
          const scores: RunScores = {
            run: i + 1,
            performance: score("performance"),
            accessibility: score("accessibility"),
            bestPractices: score("best-practices"),
            seo: score("seo"),
            tbtMs: numeric("total-blocking-time"),
            lcpMs: numeric("largest-contentful-paint"),
            benchmarkIndex: Math.round(lhr.environment?.benchmarkIndex ?? Number.NaN),
            opportunities,
            report,
          };
          results.get(page)!.get(target.name)!.push(scores);
          console.log(
            `  run ${i + 1}/${runs} ${target.name.padEnd(9)} ${page}: performance ${scores.performance}, ` +
              `accessibility ${scores.accessibility}, TBT ${scores.tbtMs} ms, benchmarkIndex ${scores.benchmarkIndex}`,
          );
        }
      }
    }
  } finally {
    await browser.close();
  }
  return results;
}

/** The verdicts of one page: performance (relative to the baseline when given), accessibility. */
export function judgePage(page: string, candidate: Medians, baseline?: Medians): BudgetJudgement[] {
  return [
    judgeBudget({
      name: `Lighthouse performance ${page}`,
      candidate: candidate.performance,
      baseline: baseline?.performance,
      budget: LIGHTHOUSE_BUDGET.performance,
      better: "higher",
      unit: "",
    }),
    judgeBudget({
      name: `Lighthouse accessibility ${page}`,
      candidate: candidate.accessibility,
      budget: LIGHTHOUSE_BUDGET.accessibility,
      better: "higher",
      unit: "",
    }),
  ];
}

const list = (runs: readonly RunScores[], key: keyof Medians) => runs.map((r) => r[key]).join(", ");

function describeTarget(label: string, t: TargetResult): string {
  return (
    `  ${label.padEnd(10)} performance ${t.median.performance} (${list(t.runs, "performance")})  ` +
    `accessibility ${t.median.accessibility}  best-practices ${t.median.bestPractices}  seo ${t.median.seo}  ` +
    `TBT ${t.median.tbtMs} ms (${list(t.runs, "tbtMs")})  LCP ${t.median.lcpMs} ms  ` +
    `benchmarkIndex ${list(t.runs, "benchmarkIndex")}`
  );
}

const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;

export function formatPage(r: PageResult, runs: number): string {
  const lines = [`${r.page} (median of ${runs})`, describeTarget("candidate", r.candidate)];
  if (r.baseline) {
    lines.push(describeTarget("baseline", r.baseline));
    const c = r.candidate.median;
    const b = r.baseline.median;
    lines.push(
      `  difference performance ${signed(c.performance - b.performance)}, accessibility ${signed(
        c.accessibility - b.accessibility,
      )}, TBT ${signed(c.tbtMs - b.tbtMs)} ms, LCP ${signed(c.lcpMs - b.lcpMs)} ms`,
    );
  }
  const medianRun =
    r.candidate.runs.find((run) => run.performance === r.candidate.median.performance) ??
    r.candidate.runs[0];
  if (medianRun) lines.push(`  report: ${medianRun.report.html}`);
  for (const o of medianRun?.opportunities.slice(0, 3) ?? []) {
    lines.push(`  opportunity: ${o.title} (${o.id}, ~${o.savingsMs} ms)`);
  }
  for (const v of r.verdicts) lines.push(`  ${v.ok ? "ok  " : "FAIL"} ${v.message}`);
  return lines.join("\n");
}

async function main() {
  const base = arg("--base", process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3101");
  const baselineBase = arg("--baseline-base", "");
  const runs = Number.parseInt(arg("--runs", String(DEFAULT_RUNS)), 10);
  if (!Number.isInteger(runs) || runs < 1) {
    console.error("lighthouse: --runs takes a whole number of at least 1.");
    process.exit(1);
  }
  if (runs < 3) console.warn(`lighthouse: ${runs} run(s) per page; budgets assume a median of 3.`);
  const assert = !process.argv.includes("--no-assert");
  const battery = queryOnBattery();

  const targets: { name: TargetName; base: string }[] = [{ name: "candidate", base }];
  if (baselineBase) targets.push({ name: "baseline", base: baselineBase });
  console.log(
    `Lighthouse: ${runs} run(s) per page on ${targets.map((t) => `${t.name} ${t.base}`).join(" and ")}` +
      (targets.length > 1 ? ", alternating" : ""),
  );
  const raw = await runLighthouse(targets, LIGHTHOUSE_PAGES, runs);

  const pages: PageResult[] = [];
  for (const page of LIGHTHOUSE_PAGES) {
    const byTarget = raw.get(page)!;
    const target = (name: TargetName): TargetResult | undefined => {
      const r = byTarget.get(name);
      const t = targets.find((x) => x.name === name);
      return r && t ? { base: t.base, runs: r, median: medians(r) } : undefined;
    };
    const candidate = target("candidate")!;
    const baseline = target("baseline");
    pages.push({
      page,
      candidate,
      ...(baseline ? { baseline } : {}),
      verdicts: judgePage(page, candidate.median, baseline?.median),
    });
  }

  const benchmarks = pages.flatMap((p) =>
    [p.candidate, p.baseline].flatMap((t) => t?.runs.map((r) => r.benchmarkIndex) ?? []),
  );
  const machine = machineInfo(await battery, benchmarks);
  const summary: PerfSummary = {
    generatedAt: new Date().toISOString(),
    machine,
    runs,
    targets: { candidate: base, ...(baselineBase ? { baseline: baselineBase } : {}) },
    lighthouse: pages,
  };
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(SUMMARY_FILE, `${JSON.stringify(summary, null, 2)}\n`);

  console.log(`\n${formatMachine(machine)}`);
  for (const p of pages) console.log(`\n${formatPage(p, runs)}`);
  console.log(`\nsummary: ${SUMMARY_FILE}`);

  const failures = pages.flatMap((p) => p.verdicts.filter((v) => !v.ok));
  if (failures.length > 0) {
    console.error(`\nLighthouse budget not met:\n  ${failures.map((f) => f.message).join("\n  ")}`);
    if (assert) process.exit(1);
  } else {
    console.log(
      `\nLighthouse budget met (performance >= ${LIGHTHOUSE_BUDGET.performance}` +
        `${baselineBase ? " or no regression against the baseline" : ""}, accessibility >= ${LIGHTHOUSE_BUDGET.accessibility}).`,
    );
  }
}

if (process.argv[1] && /lighthouse\.ts$/.test(process.argv[1])) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
