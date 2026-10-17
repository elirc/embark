// @vitest-environment node
/**
 * Milestone 12, performance round 2: scripts/compile-hints.ts puts V8's
 * `//# allFunctionsCalledOnLoad` hint on the first line of every browser chunk, once, and
 * `--check` (also a perf budget) lists the chunks without it.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  addCompileHints,
  checkCompileHints,
  COMPILE_HINT,
  hasCompileHint,
  listChunks,
  missingCompileHints,
  withCompileHint,
} from "../../scripts/compile-hints";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-hints-"));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("compile hints", () => {
  it("prepends the hint as the first line, once", () => {
    const source = "(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push([1,(e)=>{}]);";
    const hinted = withCompileHint(source);
    expect(hinted).toBe(`${COMPILE_HINT}\n${source}`);
    expect(hasCompileHint(hinted)).toBe(true);
    expect(withCompileHint(hinted)).toBe(hinted);
    expect(hasCompileHint(source)).toBe(false);
  });

  it("is the exact magic comment Chromium looks for", () => {
    expect(COMPILE_HINT).toBe("//# allFunctionsCalledOnLoad");
  });

  it("updates every .js chunk under the directory and nothing else", () => {
    const dir = path.join(tmp, "static", "chunks");
    fs.mkdirSync(path.join(dir, "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "a.js"), "var a=1;");
    fs.writeFileSync(path.join(dir, "nested", "b.js"), "var b=2;");
    fs.writeFileSync(path.join(dir, "c.css"), "body{}");
    expect(
      listChunks(dir)
        .map((f) => path.basename(f))
        .sort(),
    ).toEqual(["a.js", "b.js"]);

    expect(addCompileHints(dir)).toEqual({ total: 2, changed: 2 });
    expect(fs.readFileSync(path.join(dir, "a.js"), "utf8")).toBe(`${COMPILE_HINT}\nvar a=1;`);
    expect(fs.readFileSync(path.join(dir, "nested", "b.js"), "utf8")).toBe(
      `${COMPILE_HINT}\nvar b=2;`,
    );
    expect(fs.readFileSync(path.join(dir, "c.css"), "utf8")).toBe("body{}");
    // Idempotent: a second run (a perf run with --skip-build) changes nothing.
    expect(addCompileHints(dir)).toEqual({ total: 2, changed: 0 });
  });

  it("does nothing when there is no build", () => {
    expect(addCompileHints(path.join(tmp, "missing"))).toEqual({ total: 0, changed: 0 });
  });
});

/** A fixture build directory: `<dir>/static/chunks` with the given chunks. */
function fixtureBuild(name: string, chunks: Record<string, string>): string {
  const nextDir = path.join(tmp, name, ".next");
  for (const [rel, source] of Object.entries(chunks)) {
    const file = path.join(nextDir, "static", "chunks", rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
  }
  return nextDir;
}

describe("compile hints: the check (`--check`, and the perf budget)", () => {
  it("passes a build whose every chunk carries the hint", () => {
    const nextDir = fixtureBuild("hinted", {
      "a.js": withCompileHint("var a=1;"),
      "app/page-b.js": withCompileHint("var b=2;"),
    });
    const chunksDir = path.join(nextDir, "static", "chunks");
    expect(missingCompileHints(chunksDir)).toEqual({ total: 2, missing: [] });
    const report = checkCompileHints(nextDir);
    expect(report.ok).toBe(true);
    expect(report.lines.join("\n")).toMatch(/all 2 chunk\(s\) .* are hinted/);
  });

  it("fails a plain `next build` and lists every chunk without the hint", () => {
    const nextDir = fixtureBuild("plain", {
      "a.js": withCompileHint("var a=1;"),
      "b.js": "var b=2;",
      "app/page-c.js": "var c=3;",
      // The hint somewhere other than the first line does not count.
      "d.js": `var d=4;\n${COMPILE_HINT}\n`,
    });
    const chunksDir = path.join(nextDir, "static", "chunks");
    const { total, missing } = missingCompileHints(chunksDir);
    expect(total).toBe(4);
    expect(
      missing.map((f) => path.relative(chunksDir, f).split(path.sep).join("/")).sort(),
    ).toEqual(["app/page-c.js", "b.js", "d.js"]);
    const report = checkCompileHints(nextDir);
    expect(report.ok).toBe(false);
    const text = report.lines.join("\n");
    expect(text).toContain("3 of 4 chunk(s)");
    expect(text).toContain("  static/chunks/b.js");
    expect(text).toContain("  static/chunks/app/page-c.js");
    expect(text).not.toContain("static/chunks/a.js");
    expect(text).toMatch(/npm run build/);
    expect(text).toMatch(/HOIST_DIST_DIR/);
  });

  it("the check passes after adding the hints", () => {
    const nextDir = fixtureBuild("fixed", { "a.js": "var a=1;", "b.js": "var b=2;" });
    expect(checkCompileHints(nextDir).ok).toBe(false);
    addCompileHints(path.join(nextDir, "static", "chunks"));
    expect(checkCompileHints(nextDir).ok).toBe(true);
  });

  it("fails a build directory without chunks", () => {
    const report = checkCompileHints(path.join(tmp, "no-build", ".next"));
    expect(report.ok).toBe(false);
    expect(report.lines[0]).toMatch(/no chunks/);
  });
});
