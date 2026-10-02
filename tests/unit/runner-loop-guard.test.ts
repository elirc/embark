// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "acorn";
import { loopGuard } from "@/lib/runner/loop-guard";
import { mapColumn } from "@/lib/runner/edits";
import { LOOP_GUARD_MESSAGE, LOOP_GUARD_MS } from "@/lib/runner/constants";

/** A controllable `__hoist$lg`: time advances `step` ms per check. */
function installGuard(step = 1) {
  let now = 0;
  let tripped = false;
  const trips: [string, number][] = [];
  const guard = {
    s: () => (tripped ? -Infinity : now),
    n: () => (now += step),
    t: (file: string, line: number) => {
      tripped = true;
      trips.push([file, line]);
      const error = new Error(LOOP_GUARD_MESSAGE);
      error.name = "LoopGuardError";
      throw error;
    },
  };
  (globalThis as Record<string, unknown>).__hoist$lg = guard;
  return { trips, reset: () => ((tripped = false), (now = 0)) };
}

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string,
) => () => Promise<unknown>;

/** Run guarded code (no imports/exports) and return what it returns. */
async function runGuarded(source: string): Promise<unknown> {
  const { code } = loopGuard(source, "main.js", { script: true });
  return new AsyncFunction(code)();
}

function linesOf(code: string): number {
  return code.split("\n").length;
}

describe("loop guard transform", () => {
  let guard: ReturnType<typeof installGuard>;
  beforeEach(() => {
    guard = installGuard();
  });
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__hoist$lg;
  });

  const shapes: [string, string, unknown][] = [
    ["for", "let s = 0;\nfor (let i = 0; i < 5; i++) {\n  s += i;\n}\nreturn s;", 10],
    ["for without a body block", "let s = 0;\nfor (let i = 0; i < 5; i++) s += i;\nreturn s;", 10],
    [
      "for-in",
      "const o = { a: 1, b: 2 };\nlet keys = '';\nfor (const k in o) keys += k;\nreturn keys;",
      "ab",
    ],
    ["for-of", "let s = 0;\nfor (const n of [1, 2, 3]) { s += n; }\nreturn s;", 6],
    [
      "for await",
      "let s = 0;\nfor await (const n of [Promise.resolve(2), 3]) s += n;\nreturn s;",
      5,
    ],
    ["while", "let n = 3, s = '';\nwhile (n > 0) { s += n; n--; }\nreturn s;", "321"],
    ["while without braces", "let n = 3;\nwhile (n > 0) n--;\nreturn n;", 0],
    ["empty body", "let n = 3;\nwhile (n-- > 0);\nreturn n;", -1],
    ["do-while", "let n = 0;\ndo { n++; } while (n < 4);\nreturn n;", 4],
    ["do-while without braces", "let n = 0;\ndo n += 2; while (n < 5)\nreturn n;", 6],
    [
      "labelled loops with continue and break",
      "let out = '';\nouter: for (let i = 0; i < 3; i++) {\n  inner: for (let j = 0; j < 3; j++) {\n    if (j === 1) continue outer;\n    if (i === 2) break outer;\n    out += i + '' + j + ' ';\n  }\n}\nreturn out;",
      "00 10 ",
    ],
    [
      "two labels on one loop",
      "let n = 0;\na: b: while (true) { n++; if (n > 2) break a; continue b; }\nreturn n;",
      3,
    ],
    [
      "nested non-block loops",
      "let s = 0;\nfor (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s++;\nreturn s;",
      6,
    ],
    [
      "loop as an if body",
      "let s = 0;\nif (true) for (let i = 0; i < 3; i++) s++; else while (false);\nreturn s;",
      3,
    ],
    [
      "sibling loops on one line",
      "let a = 0, b = 0;\nwhile(a<2)a++;while(b<3)b++;\nreturn a + b;",
      5,
    ],
    [
      "loop inside an arrow function",
      "const sum = (xs) => { let t = 0; for (const x of xs) t += x; return t; };\nreturn sum([4, 5]);",
      9,
    ],
    [
      "loop inside a generator",
      "function* count() { let i = 0; while (i < 3) yield i++; }\nreturn [...count()].join(',');",
      "0,1,2",
    ],
    [
      "loop inside a class method",
      "class C { m() { let n = 0; do n++; while (n < 2); return n; } }\nreturn new C().m();",
      2,
    ],
    [
      "switch case with a loop",
      "let n = 0;\nswitch (1) { case 1: while (n < 2) n++; }\nreturn n;",
      2,
    ],
  ];

  it.each(shapes)("keeps behaviour and line count: %s", async (_name, source, expected) => {
    const { code } = loopGuard(source, "main.js", { script: true });
    expect(linesOf(code)).toBe(linesOf(source));
    expect(() =>
      parse(code, {
        ecmaVersion: "latest",
        sourceType: "module",
        allowReturnOutsideFunction: true,
      }),
    ).not.toThrow();
    await expect(runGuarded(source)).resolves.toEqual(expected);
  });

  it("guards every loop kind", () => {
    const source =
      "for(;;){}\nfor(const a in {}){}\nfor(const a of []){}\nwhile(0){}\ndo{}while(0)\n";
    const { code } = loopGuard(source);
    expect(code.match(/__hoist\$lg\.s\(\)/g)).toHaveLength(5);
    expect(code.match(/__hoist\$lg\.t\(/g)).toHaveLength(5);
  });

  it("puts each check on the loop's own line with its file", () => {
    const { code } = loopGuard("const a = 1;\n\nwhile (a) {\n}\n", "lib/util.js");
    const lines = code.split("\n");
    expect(lines[2]).toContain('__hoist$lg.t("lib/util.js",3)');
    expect(lines[2]).toContain(`>${LOOP_GUARD_MS})`);
  });

  it("stops an infinite loop once it has run for LOOP_GUARD_MS and reports the loop's line", async () => {
    await expect(runGuarded("let n = 0;\nwhile (true) {\n  n++;\n}\n")).rejects.toThrow(
      LOOP_GUARD_MESSAGE,
    );
    expect(guard.trips).toEqual([["main.js", 2]]);
  });

  it("stays tripped: a caught guard error makes the next loop throw at once", async () => {
    const source =
      "try { for (;;) {} } catch (e) {}\nlet ran = 0;\ntry { while (true) { ran++; } } catch (e) { return ran + ':' + e.name; }";
    await expect(runGuarded(source)).resolves.toBe("0:LoopGuardError");
  });

  it("gives nested and recursive loops their own clocks", async () => {
    // 100 outer x 20 inner iterations at 1 fake ms per check stays under the limit per loop entry.
    installGuard(1);
    const source =
      "let n = 0;\nfor (let i = 0; i < 100; i++) {\n  for (let j = 0; j < 20; j++) n++;\n}\nreturn n;";
    await expect(runGuarded(source)).resolves.toBe(2000);
  });

  it("maps a column after an inserted guard back to the original column", () => {
    const source = "let x = 0; while (x < 1) { x.y.z; }";
    const { code, edits } = loopGuard(source);
    const transformedCol = code.indexOf("x.y.z");
    expect(mapColumn(edits, 1, transformedCol)).toBe(source.indexOf("x.y.z"));
    expect(mapColumn(edits, 1, 4)).toBe(4);
  });

  it("leaves code without loops untouched", () => {
    const source = "const a = 1;\nexport function f() { return a; }\n";
    expect(loopGuard(source).code).toBe(source);
  });
});
