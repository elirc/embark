// @vitest-environment node
/**
 * Milestone 12, performance round 2: scripts/compile-hints.ts puts V8's
 * `//# allFunctionsCalledOnLoad` hint on the first line of every browser chunk, once.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  addCompileHints,
  COMPILE_HINT,
  hasCompileHint,
  listChunks,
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
