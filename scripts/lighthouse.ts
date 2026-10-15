/**
 * Lighthouse budget (milestone 12, SPEC 10 Quality): performance >= 90 and accessibility >= 95 on
 * the landing page and a lesson page, against a PRODUCTION server.
 *
 *   npx tsx scripts/lighthouse.ts [--base http://localhost:3100] [--no-assert]
 *
 * Uses the `lighthouse` package with the Chromium that Playwright installed (no extra download):
 * Playwright launches Chromium with a remote-debugging port and Lighthouse connects to it.
 * Default Lighthouse settings (mobile emulation, simulated slow 4G, 4x CPU) are kept so scores
 * compare with PageSpeed Insights. Reports go to `.lighthouse/` (git-ignored) as HTML and JSON.
 * `npm run perf` runs this after the Playwright perf suite.
 */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";

export const LIGHTHOUSE_BUDGET = { performance: 90, accessibility: 95 } as const;
export const LIGHTHOUSE_PAGES = ["/", "/lessons/first-steps/printing"] as const;
export const REPORT_DIR = ".lighthouse";

export interface PageScores {
  url: string;
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  /** Largest "opportunity" audits, best saving first. */
  opportunities: { id: string; title: string; savingsMs: number }[];
  report: { html: string; json: string };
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

export async function runLighthouse(base: string, pages: readonly string[]): Promise<PageScores[]> {
  const { default: lighthouse } = await import("lighthouse");
  const port = await freePort();
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
  const results: PageScores[] = [];
  try {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
    for (const page of pages) {
      const url = new URL(page, base).toString();
      const run = await lighthouse(url, {
        port,
        output: ["html", "json"],
        logLevel: "error",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      });
      if (!run) throw new Error(`Lighthouse returned nothing for ${url}`);
      const { lhr } = run;
      const [html, json] = run.report as [string, string];
      const name = slug(url);
      const report = {
        html: path.join(REPORT_DIR, `${name}.html`),
        json: path.join(REPORT_DIR, `${name}.json`),
      };
      fs.writeFileSync(report.html, html);
      fs.writeFileSync(report.json, json);
      const score = (id: string) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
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
      results.push({
        url,
        performance: score("performance"),
        accessibility: score("accessibility"),
        bestPractices: score("best-practices"),
        seo: score("seo"),
        opportunities,
        report,
      });
    }
  } finally {
    await browser.close();
  }
  return results;
}

export function belowBudget(results: readonly PageScores[]): string[] {
  const failures: string[] = [];
  for (const r of results) {
    if (r.performance < LIGHTHOUSE_BUDGET.performance)
      failures.push(`${r.url}: performance ${r.performance} < ${LIGHTHOUSE_BUDGET.performance}`);
    if (r.accessibility < LIGHTHOUSE_BUDGET.accessibility)
      failures.push(
        `${r.url}: accessibility ${r.accessibility} < ${LIGHTHOUSE_BUDGET.accessibility}`,
      );
  }
  return failures;
}

async function main() {
  const base = arg("--base", process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100");
  const assert = !process.argv.includes("--no-assert");
  const results = await runLighthouse(base, LIGHTHOUSE_PAGES);
  for (const r of results) {
    console.log(
      `${r.url}\n  performance ${r.performance}  accessibility ${r.accessibility}  best-practices ${r.bestPractices}  seo ${r.seo}\n  report: ${r.report.html}`,
    );
    for (const o of r.opportunities.slice(0, 3)) {
      console.log(`  opportunity: ${o.title} (${o.id}, ~${o.savingsMs} ms)`);
    }
  }
  const failures = belowBudget(results);
  if (failures.length > 0) {
    console.error(`\nLighthouse budget not met:\n  ${failures.join("\n  ")}`);
    if (assert) process.exit(1);
  } else {
    console.log(
      `\nLighthouse budget met (performance >= ${LIGHTHOUSE_BUDGET.performance}, accessibility >= ${LIGHTHOUSE_BUDGET.accessibility}).`,
    );
  }
}

if (process.argv[1] && /lighthouse\.ts$/.test(process.argv[1])) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
