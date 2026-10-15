// @vitest-environment node
/**
 * Milestone 12 performance budgets (scripts/perf-budgets.ts): the pure measuring functions on a
 * fixture build, the budget constants, and the two artefacts that exist without a Next build
 * (the sandbox runtime, built by `pretest`, and the search index when present). The route
 * budgets over a real `.next` run in the perf suite (`npm run perf`), which builds first.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  BUDGETS,
  chunksFromHtml,
  fileBytes,
  formatTable,
  isEditorChunk,
  KIB,
  measureRoute,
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
      searchIndexBytes: 950 * KIB,
      sandboxRuntimeBytes: 120 * KIB,
    });
  });

  it("the sandbox runtime bundle stays under 120 KiB", () => {
    // Built by `pretest` (scripts/build-sandbox.ts); every helper library is inlined in it.
    const runtime = path.join(ROOT, "public", "sandbox", "runtime.js");
    expect(fs.existsSync(runtime)).toBe(true);
    expect(fileBytes(runtime)).toBeLessThanOrEqual(BUDGETS.sandboxRuntimeBytes);
  });

  it("the expanded search index, when built, stays under 950 KiB", () => {
    // Written by `predev` / `prebuild` / `npm run build:search` (git-ignored). The perf suite
    // asserts it after a build; here only when a copy exists, so a clean clone's unit run passes.
    const index = path.join(ROOT, "public", "search-index.json");
    if (!fs.existsSync(index)) return;
    expect(fileBytes(index)).toBeLessThanOrEqual(BUDGETS.searchIndexBytes);
  });
});
