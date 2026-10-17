// @vitest-environment node
/**
 * Milestone 12 performance budgets (scripts/perf-budgets.ts): the pure measuring functions on a
 * fixture build, the budget constants, and the two artefacts that exist without a Next build
 * (the sandbox runtime, built by `pretest`, and the search index when present). The route
 * budgets over a real `.next` run in the perf suite (`npm run perf`), which builds first. Also the
 * compile-hint budget on fixture builds, and the timing helpers the perf scripts share (median,
 * the verdict with and without a baseline, the machine line).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { COMPILE_HINT } from "../../scripts/compile-hints";
import {
  BASELINE_TOLERANCE,
  BUDGETS,
  chunksFromHtml,
  compileHintRow,
  fileBytes,
  formatMachine,
  formatTable,
  isEditorChunk,
  judgeBudget,
  KIB,
  machineInfo,
  measureRoute,
  median,
  overBudget,
  readAppBuildManifest,
  ROUTES,
} from "../../scripts/perf-budgets";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-perf-"));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

// Pseudo-random text so gzip keeps the fixture sizes apart (repeated characters would all shrink
// to a few bytes).
let seed = 7;
const noise = (n: number) =>
  Array.from({ length: n }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return String.fromCharCode(33 + (seed % 90));
  }).join("");

function fakeBuild(options: { manifest: boolean }) {
  const next = path.join(tmp, options.manifest ? "with-manifest" : "html-only", ".next");
  fs.mkdirSync(path.join(next, "static", "chunks"), { recursive: true });
  fs.mkdirSync(path.join(next, "server", "app", "lessons", "first-steps"), { recursive: true });
  const write = (rel: string, text: string) => fs.writeFileSync(path.join(next, rel), text);
  write("static/chunks/main.js", noise(10 * KIB));
  write("static/chunks/landing.js", noise(5 * KIB));
  write("static/chunks/lesson.js", noise(7 * KIB));
  write("static/chunks/polyfills.js", noise(KIB));
  write("static/chunks/editor.js", `${noise(2 * KIB)} .cm-editor{} cm-content`);
  const html = (chunks: string[]) =>
    `<!doctype html><html><head>${chunks
      .map((c) => `<link rel="preload" as="script" href="/_next/static/chunks/${c}">`)
      .join("")}<link rel="stylesheet" href="/_next/static/css/app.css"></head><body>${chunks
      .map((c) => `<script src="/_next/static/chunks/${c}?v=1" async=""></script>`)
      .join("")}<script src="/sandbox/runtime.js"></script>` +
    `<script src="/_next/static/chunks/polyfills.js" noModule=""></script></body></html>`;
  write("server/app/index.html", html(["main.js", "landing.js"]));
  write(
    "server/app/lessons/first-steps/printing.html",
    html(["main.js", "lesson.js", "editor.js"]),
  );
  if (options.manifest) {
    write(
      "app-build-manifest.json",
      JSON.stringify({
        pages: {
          "/page": ["static/chunks/main.js", "static/chunks/landing.js", "static/css/app.css"],
          "/lessons/[track]/[lesson]/page": [
            "static/chunks/main.js",
            "static/chunks/lesson.js",
            "static/chunks/editor.js",
          ],
        },
      }),
    );
  }
  return next;
}

describe("perf budgets: measuring", () => {
  it("reads the script chunks of a prerendered page from its HTML, once each, nomodule aside", () => {
    const html =
      '<link rel="preload" as="script" href="/_next/static/chunks/a.js">' +
      '<link rel="preload" as="font" href="/_next/static/media/f.woff2">' +
      '<script src="/_next/static/chunks/a.js?v=2" async=""></script>' +
      '<script src="/_next/static/chunks/b.js"></script>' +
      '<script src="/_next/static/chunks/polyfills.js" noModule=""></script>' +
      '<script src="/sandbox/runtime.js"></script>' +
      '<script src="https://example.com/x.js"></script>';
    expect(chunksFromHtml(html)).toEqual(["static/chunks/a.js", "static/chunks/b.js"]);
  });

  it("recognises a chunk that bundles CodeMirror", () => {
    expect(isEditorChunk('n.className="cm-editor"')).toBe(true);
    expect(isEditorChunk("@codemirror/view")).toBe(true);
    expect(isEditorChunk("plain react code")).toBe(false);
  });

  it("measures a route from the app build manifest, editor chunk marked and excluded", () => {
    const next = fakeBuild({ manifest: true });
    expect(readAppBuildManifest(next)?.pages["/page"]).toHaveLength(3);
    const landing = measureRoute(next, ROUTES.landing);
    expect(landing.chunks.map((c) => c.path)).toEqual([
      "static/chunks/main.js",
      "static/chunks/landing.js",
    ]);
    expect(landing.totalBytes).toBe(15 * KIB);
    expect(landing.gzipBytes).toBeGreaterThan(0);
    expect(landing.gzipBytes).toBeLessThan(landing.totalBytes);
    expect(landing.budgetGzipBytes).toBe(landing.gzipBytes);

    const lesson = measureRoute(next, ROUTES.lesson);
    const editor = lesson.chunks.find((c) => c.path.endsWith("editor.js"))!;
    expect(editor.editor).toBe(true);
    expect(lesson.totalBytes).toBeGreaterThan(19 * KIB);
    expect(lesson.budgetGzipBytes).toBe(lesson.gzipBytes - editor.gzipBytes);
    expect(lesson.budgetGzipBytes).toBeGreaterThan(0);
  });

  it("falls back to the prerendered HTML when there is no manifest", () => {
    const next = fakeBuild({ manifest: false });
    expect(readAppBuildManifest(next)).toBeNull();
    const lesson = measureRoute(next, ROUTES.lesson);
    expect(lesson.chunks.map((c) => c.path)).toEqual([
      "static/chunks/main.js",
      "static/chunks/lesson.js",
      "static/chunks/editor.js",
    ]);
    expect(lesson.totalBytes).toBeGreaterThan(19 * KIB);
    expect(lesson.budgetGzipBytes).toBeLessThan(lesson.gzipBytes);
  });

  it("throws a clear error without a build", () => {
    expect(() => measureRoute(path.join(tmp, "nowhere"), ROUTES.landing)).toThrow(
      /Run npm run build first/,
    );
  });

  it("formats a table and finds the rows over budget", () => {
    const rows = [
      { name: "a", bytes: 100 * KIB, budget: 200 * KIB },
      { name: "bb", bytes: 301 * KIB, budget: 300 * KIB, detail: "3 chunks" },
    ];
    expect(overBudget(rows).map((r) => r.name)).toEqual(["bb"]);
    const table = formatTable(rows);
    expect(table).toContain("a    100.0 KiB / 200.0 KiB  ok");
    expect(table).toContain("bb   301.0 KiB / 300.0 KiB  OVER  (3 chunks)");
  });
});

describe("perf budgets: the chosen numbers", () => {
  it("match the documented budgets including the Studio and curriculum expansions", () => {
    expect(BUDGETS).toEqual({
      landingFirstLoadGzipBytes: 200 * KIB,
      lessonFirstLoadGzipBytes: 300 * KIB,
      searchIndexBytes: 1075 * KIB,
      handbookIndexBytes: 1350 * KIB,
      sandboxRuntimeBytes: 120 * KIB,
    });
  });

  it("the sandbox runtime bundle stays under 120 KiB", () => {
    // Built by `pretest` (scripts/build-sandbox.ts); every helper library is inlined in it.
    const runtime = path.join(ROOT, "public", "sandbox", "runtime.js");
    expect(fs.existsSync(runtime)).toBe(true);
    expect(fileBytes(runtime)).toBeLessThanOrEqual(BUDGETS.sandboxRuntimeBytes);
  });

  it("the search index, with the handbook pages, when built, stays under 1,075 KiB", () => {
    // Written by `predev` / `prebuild` / `npm run build:search` (git-ignored). The perf suite
    // asserts it after a build; here only when a copy exists, so a clean clone's unit run passes.
    const index = path.join(ROOT, "public", "search-index.json");
    if (!fs.existsSync(index)) return;
    expect(fileBytes(index)).toBeLessThanOrEqual(BUDGETS.searchIndexBytes);
  });

  it("the handbook search index, when built, stays under 1,350 KiB", () => {
    // Written with the search index (scripts/build-handbook-index.ts); git-ignored like it.
    const index = path.join(ROOT, "public", "handbook-index.json");
    if (!fs.existsSync(index)) return;
    expect(fileBytes(index)).toBeLessThanOrEqual(BUDGETS.handbookIndexBytes);
  });
});

describe("perf budgets: the V8 compile hint on every chunk", () => {
  it("is met when every chunk of the build starts with the hint", () => {
    const next = fakeBuild({ manifest: false });
    for (const f of fs.readdirSync(path.join(next, "static", "chunks"))) {
      const file = path.join(next, "static", "chunks", f);
      fs.writeFileSync(file, `${COMPILE_HINT}\n${fs.readFileSync(file, "utf8")}`);
    }
    const row = compileHintRow(next);
    expect(row).toMatchObject({ bytes: 0, budget: 0, unit: "chunks" });
    expect(row.detail).toBe("all 5 chunks hinted");
    expect(overBudget([row])).toEqual([]);
    expect(formatTable([row])).toMatch(/0 chunks \/\s+0 chunks {2}ok {2}\(all 5 chunks hinted\)/);
  });

  it("is over budget for a plain `next build`, naming the chunks and the fix", () => {
    const next = fakeBuild({ manifest: true });
    const row = compileHintRow(next);
    expect(row.bytes).toBe(5);
    expect(overBudget([row])).toHaveLength(1);
    expect(row.detail).toMatch(/^5 of 5 without the hint: static\/chunks\/\S+\.js/);
    expect(row.detail).toContain("npm run build");
    expect(row.detail).toContain("HOIST_DIST_DIR");
    expect(formatTable([row])).toMatch(/5 chunks \/\s+0 chunks {2}OVER/);
  });

  it("is over budget when the build has no chunks at all", () => {
    const row = compileHintRow(path.join(tmp, "empty-build"));
    expect(overBudget([row])).toHaveLength(1);
    expect(row.detail).toMatch(/no chunks/);
  });
});

describe("timing budgets: median and verdict", () => {
  it("takes the median of odd and even counts", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1622, 1663, 2400])).toBe(1663);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  it("without a baseline, applies the budget absolutely", () => {
    const met = judgeBudget({
      name: "tti",
      candidate: 1514,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(met).toMatchObject({ ok: true, status: "met" });
    expect(met.message).toBe("tti: 1514 ms (budget <= 2000 ms): met");
    const missed = judgeBudget({
      name: "lh",
      candidate: 86,
      budget: 90,
      better: "higher",
      unit: "",
    });
    expect(missed).toMatchObject({ ok: false, status: "missed" });
    expect(missed.message).toContain("MISSED");
  });

  it("with a baseline, a candidate inside the budget passes and reports the difference", () => {
    const v = judgeBudget({
      name: "tti",
      candidate: 1622,
      baseline: 1514,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(v).toMatchObject({ ok: true, status: "met" });
    expect(v.delta).toBeCloseTo(108 / 1514);
    expect(v.message).toContain("against the baseline's 1514 ms (+7.1%)");
    // Inside the budget but far slower than the baseline: still met, and said so.
    const slower = judgeBudget({
      name: "tti",
      candidate: 1900,
      baseline: 1400,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(slower.ok).toBe(true);
    expect(slower.message).toMatch(
      /more than 10% worse than the baseline, though inside the budget/,
    );
  });

  it("with a baseline that misses too, a candidate within 10% is no regression, said so", () => {
    const v = judgeBudget({
      name: "tti",
      candidate: 2034,
      baseline: 2010,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(v).toMatchObject({ ok: true, status: "no regression" });
    expect(v.message).toMatch(/the baseline misses it too .* no regression/);
    const score = judgeBudget({
      name: "lh",
      candidate: 82,
      baseline: 86,
      budget: 90,
      better: "higher",
      unit: "",
    });
    expect(score).toMatchObject({ ok: true, status: "no regression" });
  });

  it("is a regression when the baseline meets the budget or the candidate is beyond 10%", () => {
    const baselineMeets = judgeBudget({
      name: "tti",
      candidate: 2100,
      baseline: 1990,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(baselineMeets).toMatchObject({ ok: false, status: "regression" });
    expect(baselineMeets.message).toMatch(/while the baseline meets it: REGRESSION/);
    const beyond = judgeBudget({
      name: "tti",
      candidate: 2759,
      baseline: 2100,
      budget: 2000,
      better: "lower",
      unit: " ms",
    });
    expect(beyond).toMatchObject({ ok: false, status: "regression" });
    expect(beyond.message).toMatch(/more than 10% worse: REGRESSION/);
    const scoreBeyond = judgeBudget({
      name: "lh",
      candidate: 70,
      baseline: 86,
      budget: 90,
      better: "higher",
      unit: "",
    });
    expect(scoreBeyond.status).toBe("regression");
  });

  it("uses a 10% tolerance at exactly the boundary", () => {
    expect(BASELINE_TOLERANCE).toBe(0.1);
    const edge = judgeBudget({
      name: "t",
      candidate: 2200,
      baseline: 2000.0001,
      budget: 1000,
      better: "lower",
      unit: "",
    });
    expect(edge.status).toBe("no regression");
  });
});

describe("timing budgets: the machine line", () => {
  it("describes CPU, platform, power and the benchmarkIndex range", () => {
    const m = machineInfo(true, [1017.4, 1640, 1200]);
    expect(m.cpuModel.length).toBeGreaterThan(0);
    expect(m.logicalCpus).toBeGreaterThan(0);
    expect(m.benchmarkIndex).toEqual({ min: 1017, max: 1640, values: [1017, 1640, 1200] });
    const line = formatMachine(m);
    expect(line).toMatch(/^machine: .+ logical CPUs at \d+ MHz \(nominal\), /);
    expect(line).toContain(process.platform);
    expect(line).toContain("ON BATTERY");
    expect(line).toContain("Lighthouse benchmarkIndex 1017 to 1640 (3 runs)");
  });

  it("says when power and the benchmark are unknown", () => {
    const line = formatMachine(machineInfo(null, [Number.NaN]));
    expect(line).toContain("power source unknown");
    expect(line).toContain("no Lighthouse benchmarkIndex yet");
    expect(formatMachine(machineInfo(false, [1500]))).toMatch(
      /on mains power, Lighthouse benchmarkIndex 1500$/,
    );
  });
});
