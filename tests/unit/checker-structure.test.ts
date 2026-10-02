// @vitest-environment node
/** `structure` and `noHardcode` checks, plus the parsing helpers they use. */
import { describe, expect, it } from "vitest";
import { runTask } from "@/lib/checker";
import { matchesKeyword } from "@/lib/checker/checks/structure";
import { mutateInitializer } from "@/lib/checker/checks/no-hardcode";
import {
  inlineScripts,
  parseSource,
  primaryScript,
  searchableFiles,
  syntaxErrorOf,
} from "@/lib/checker/parse";
import { CheckSchema, type CheckInput } from "@/lib/content/schemas";
import type { RunRequest } from "@/lib/runner/types";
import type { AnyNode } from "acorn";
import { FakeSandbox, fixedSandbox, sv } from "../fixtures/sandbox/fake-sandbox";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const req = (files: Record<string, string>, entry = "main.js"): RunRequest => ({
  id: "s1",
  mode: "console",
  files,
  entry,
  helpers: [],
});

async function structure(
  source: string | Record<string, string>,
  input: Omit<Extract<CheckInput, { type: "structure" }>, "type" | "message">,
) {
  const files = typeof source === "string" ? { "main.js": source } : source;
  const check = CheckSchema.parse({
    type: "structure",
    message: "Use the right construct.",
    ...input,
  });
  return (await runTask(fixedSandbox({}), req(files), [check])).results[0]!;
}

const program = `
const total = 0;
let count = 1;
var old = 2;
function greet(name) { return "Hi " + name; }
const shout = (text) => text.toUpperCase();
const helper = function () {};
class Cart { add(item) { this.items.push(item); } }
const { a, b: [c] } = { a: 1, b: [2] };
for (let i = 0; i < 3; i++) {}
for (const x of [1]) {}
for (const k in {}) {}
while (false) {}
do {} while (false);
function fact(n) { return n <= 1 ? 1 : n * fact(n - 1); }
console.log(greet("Ada"));
document.body.append("x");
`;

describe("structure: declarations", () => {
  it("finds declarations by name and kind", async () => {
    const cases: [string, string, boolean][] = [
      ["total", "const", true],
      ["total", "let", false],
      ["count", "let", true],
      ["old", "var", true],
      ["greet", "function", true],
      ["helper", "function", true],
      ["shout", "arrow", true],
      ["greet", "arrow", false],
      ["Cart", "class", true],
      ["c", "const", true],
      ["a", "any", true],
      ["missing", "any", false],
    ];
    for (const [name, kind, expected] of cases) {
      const r = await structure(program, {
        rule: "contains",
        construct: { is: "declaration", name, kind: kind as never },
      });
      expect([name, kind, r.pass]).toEqual([name, kind, expected]);
    }
  });

  it("says how a name is declared when the kind is wrong", async () => {
    const r = await structure(program, {
      rule: "contains",
      construct: { is: "declaration", name: "count", kind: "const" },
    });
    expect(r.message).toBe("Use the right construct. Found: `count` is declared as let.");
    const arrow = await structure(program, {
      rule: "contains",
      construct: { is: "declaration", name: "shout", kind: "function" },
    });
    expect(arrow.message).toContain("`shout` is declared as an arrow function in a const");
    const none = await structure(program, {
      rule: "contains",
      construct: { is: "declaration", name: "zzz" },
    });
    expect(none.message).toBe("Use the right construct. Found: no declaration of `zzz`.");
  });
});

describe("structure: loops, calls, recursion and keywords", () => {
  it("finds each loop kind", async () => {
    for (const kind of ["for", "for-of", "for-in", "while", "do-while", "any"] as const) {
      expect(
        (await structure(program, { rule: "contains", construct: { is: "loop", kind } })).pass,
      ).toBe(true);
    }
    const r = await structure("const a = 1;", {
      rule: "contains",
      construct: { is: "loop", kind: "for" },
    });
    expect(r.message).toBe("Use the right construct. Found: no `for` loop.");
  });

  it("finds method calls with and without an object", async () => {
    expect(
      (
        await structure(program, {
          rule: "contains",
          construct: { is: "methodCall", name: "log", object: "console" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure(program, {
          rule: "contains",
          construct: { is: "methodCall", name: "append", object: "document.body" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure(program, {
          rule: "contains",
          construct: { is: "methodCall", name: "push" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure(program, {
          rule: "contains",
          construct: { is: "methodCall", name: "log", object: "window" },
        })
      ).pass,
    ).toBe(false);
    expect(
      (
        await structure("a?.b?.map(x => x);", {
          rule: "contains",
          construct: { is: "methodCall", name: "map" },
        })
      ).pass,
    ).toBe(true);
  });

  it("finds recursive calls", async () => {
    expect(
      (
        await structure(program, {
          rule: "contains",
          construct: { is: "recursiveCall", name: "fact" },
        })
      ).pass,
    ).toBe(true);
    const r = await structure(program, {
      rule: "contains",
      construct: { is: "recursiveCall", name: "greet" },
    });
    expect(r.message).toBe(
      "Use the right construct. Found: no call to `greet` inside `greet` itself.",
    );
    const gone = await structure(program, {
      rule: "contains",
      construct: { is: "recursiveCall", name: "nope" },
    });
    expect(gone.message).toContain("there is no function called `nope`");
    const method = "const o = { walk(n) { if (n > 0) this.walk(n - 1); } };";
    expect(
      (
        await structure(method, {
          rule: "contains",
          construct: { is: "recursiveCall", name: "walk" },
        })
      ).pass,
    ).toBe(true);
  });

  it("enforces lacks with the offending line", async () => {
    const r = await structure(program, {
      rule: "lacks",
      construct: { is: "keyword", name: "var" },
    });
    expect(r.message).toBe("Use the right construct. Found: `var` on line 4.");
    expect(
      (
        await structure("const a = 1 === 1;", {
          rule: "lacks",
          construct: { is: "keyword", name: "==" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure("const a = 1 == 1;", {
          rule: "lacks",
          construct: { is: "keyword", name: "==" },
        })
      ).pass,
    ).toBe(false);
  });

  it("searches inside a named function with `within`", async () => {
    const src =
      "function a() { for (;;) { break; } }\nfunction b() { return 1; }\nconst c = () => { while (false) {} };";
    expect(
      (
        await structure(src, {
          rule: "contains",
          within: "a",
          construct: { is: "loop", kind: "for" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure(src, {
          rule: "contains",
          within: "b",
          construct: { is: "loop", kind: "for" },
        })
      ).message,
    ).toContain("inside `b`");
    expect(
      (
        await structure(src, {
          rule: "contains",
          within: "c",
          construct: { is: "loop", kind: "while" },
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await structure(src, {
          rule: "contains",
          within: "zz",
          construct: { is: "keyword", name: "return" },
        })
      ).message,
    ).toContain("there is no function called `zz`");
    expect(
      (
        await structure(src, {
          rule: "lacks",
          within: "b",
          construct: { is: "keyword", name: "break" },
        })
      ).pass,
    ).toBe(true);
  });

  it("limits the search with `file`, reads inline HTML scripts and reports syntax errors", async () => {
    const files = {
      "a.js": "for (;;) {}",
      "b.js": "const x = 1;",
      "index.html": '<script>let y = 2;</script><script src="a.js"></script>',
    };
    expect(
      (await structure(files, { rule: "contains", file: "b.js", construct: { is: "loop" } })).pass,
    ).toBe(false);
    expect((await structure(files, { rule: "contains", construct: { is: "loop" } })).pass).toBe(
      true,
    );
    expect(
      (await structure(files, { rule: "contains", construct: { is: "keyword", name: "let" } }))
        .pass,
    ).toBe(true);
    expect(
      (await structure(files, { rule: "contains", file: "nope.js", construct: { is: "loop" } }))
        .message,
    ).toContain("there is no file called nope.js");
    const broken = await structure("const = ;", {
      rule: "lacks",
      construct: { is: "keyword", name: "var" },
    });
    expect(broken.message).toContain("main.js has a syntax error");
    expect(
      (await structure({ "a.css": "" }, { rule: "contains", construct: { is: "loop" } })).message,
    ).toContain("no JavaScript files");
  });
});

describe("structure: functionCall", () => {
  const calls = `
function greet(name) { return "Hi " + name; }
function shout(text) { return greet(text).toUpperCase(); }
console.log(greet("Ada"));
console.log(greet?.("Grace"));
const helper = { greet() {} };
helper.greet();
render();
`;

  it("matches plain calls only, not method calls", async () => {
    const contains = (name: string) =>
      structure(calls, { rule: "contains", construct: { is: "functionCall", name } });
    expect((await contains("greet")).pass).toBe(true);
    expect((await contains("render")).pass).toBe(true);
    // `console.log(...)` and `x.toUpperCase()` are method calls.
    expect((await contains("log")).pass).toBe(false);
    expect((await contains("toUpperCase")).pass).toBe(false);
    const methodOnly = await structure("const o = { f() {} };\no.f();", {
      rule: "contains",
      construct: { is: "functionCall", name: "f" },
    });
    expect(methodOnly.message).toBe("Use the right construct. Found: no call to `f()`.");
  });

  it("counts calls with minCount", async () => {
    const atLeast = (minCount: number) =>
      structure(calls, {
        rule: "contains",
        construct: { is: "functionCall", name: "greet", minCount },
      });
    expect((await atLeast(3)).pass).toBe(true);
    expect((await atLeast(3)).message).toBe("Found at least 3 calls to `greet()`.");
    const four = await atLeast(4);
    expect(four.pass).toBe(false);
    expect(four.message).toBe("Use the right construct. Found: 3 calls to `greet()`.");
    const none = await structure("let x = 1;", {
      rule: "contains",
      construct: { is: "functionCall", name: "greet", minCount: 2 },
    });
    expect(none.message).toBe("Use the right construct. Found: no calls to `greet()`.");
  });

  it("honours lacks, within and file", async () => {
    const lacks = await structure(calls, {
      rule: "lacks",
      construct: { is: "functionCall", name: "render" },
    });
    expect(lacks.pass).toBe(false);
    expect(lacks.message).toBe("Use the right construct. Found: a call to `render()` on line 8.");
    expect(
      (
        await structure(calls, {
          rule: "lacks",
          construct: { is: "functionCall", name: "greet", minCount: 4 },
        })
      ).pass,
    ).toBe(true);
    const tooMany = await structure(calls, {
      rule: "lacks",
      construct: { is: "functionCall", name: "greet", minCount: 2 },
    });
    expect(tooMany.message).toBe("Use the right construct. Found: 3 calls to `greet()`.");

    const inShout = await structure(calls, {
      rule: "contains",
      within: "shout",
      construct: { is: "functionCall", name: "greet" },
    });
    expect(inShout.pass).toBe(true);
    const twiceInShout = await structure(calls, {
      rule: "contains",
      within: "shout",
      construct: { is: "functionCall", name: "greet", minCount: 2 },
    });
    expect(twiceInShout.message).toBe(
      "Use the right construct. Found: 1 call to `greet()` inside `shout`.",
    );
    expect(
      (
        await structure(calls, {
          rule: "lacks",
          within: "greet",
          construct: { is: "functionCall", name: "greet" },
        })
      ).pass,
    ).toBe(true);

    const files = { "a.js": "start();", "b.js": "stop();" };
    const inB = (name: string) =>
      structure(files, { rule: "contains", file: "b.js", construct: { is: "functionCall", name } });
    expect((await inB("stop")).pass).toBe(true);
    expect((await inB("start")).pass).toBe(false);
  });

  it("validates minCount in the schema", () => {
    const parse = (construct: unknown) =>
      CheckSchema.safeParse({ type: "structure", rule: "contains", construct, message: "m." })
        .success;
    expect(parse({ is: "functionCall", name: "greet" })).toBe(true);
    expect(parse({ is: "functionCall", name: "greet", minCount: 2 })).toBe(true);
    expect(parse({ is: "functionCall", name: "greet", minCount: 0 })).toBe(false);
    expect(parse({ is: "functionCall", name: "greet", minCount: 1.5 })).toBe(false);
    expect(parse({ is: "functionCall", name: "" })).toBe(false);
  });
});

describe("matchesKeyword", () => {
  const has = (src: string, name: string) => {
    const ast = parseSource(src)!;
    let found = false;
    const stack: unknown[] = [ast];
    while (stack.length) {
      const n = stack.pop() as AnyNode | null;
      if (!n || typeof n !== "object") continue;
      if (Array.isArray(n)) {
        stack.push(...n);
        continue;
      }
      if (typeof n.type === "string" && matchesKeyword(n, name)) found = true;
      for (const [k, v] of Object.entries(n))
        if (k !== "loc" && v && typeof v === "object") stack.push(v);
    }
    return found;
  };

  it("recognises syntax features", () => {
    const yes: [string, string][] = [
      ["async function f() { await g(); }", "await"],
      ["async function f() { for await (const x of y) {} }", "await"],
      ["const f = async () => 1;", "async"],
      ["class A extends B { constructor() { super(); this.x = 1; } }", "extends"],
      ["class A {}", "class"],
      ["new Date()", "new"],
      ["class A extends B { constructor() { super(); } }", "super"],
      ["try { a() } catch (e) {} finally {}", "try"],
      ["try { a() } catch (e) {}", "catch"],
      ["try { a() } finally {}", "finally"],
      ["throw new Error('x')", "throw"],
      ["switch (a) { case 1: break; default: }", "switch"],
      ["switch (a) { case 1: break; }", "case"],
      ["switch (a) { default: }", "default"],
      ["for (;;) { continue; }", "continue"],
      ["function* g() { yield 1; }", "yield"],
      ["import('x')", "import"],
      ["export const a = 1;", "export"],
      ["a?.b", "?."],
      ["f(...xs)", "..."],
      ["const f = () => 1;", "=>"],
      ["function f() {}", "function"],
      ["if (a) {} else {}", "else"],
      ["if (a) {}", "if"],
      ["a ? b : c", "?:"],
      ["`x${a}`", "template"],
      ["typeof a", "typeof"],
      ["a ?? b", "??"],
      ["a += 1", "+="],
      ["a++", "++"],
      ["for (const x of y) {}", "of"],
      ["for (const k in y) {}", "in"],
      ["'a' in y", "in"],
      ["do {} while (a)", "do"],
      ["while (a) {}", "while"],
      ["for (;;) {}", "for"],
      ["function f() { return; }", "return"],
      ["let a;", "let"],
    ];
    for (const [src, name] of yes) expect([src, name, has(src, name)]).toEqual([src, name, true]);
    expect(has("if (a) {}", "else")).toBe(false);
    expect(has("const a = 1;", "unknown-keyword")).toBe(false);
  });
});

describe("parse helpers", () => {
  it("picks the primary script and searchable files", () => {
    expect(primaryScript({ "main.js": "" }, "main.js")).toBe("main.js");
    expect(
      primaryScript(
        { "index.html": '<script type="module" src="./app.js"></script>', "app.js": "" },
        "index.html",
      ),
    ).toBe("app.js");
    expect(primaryScript({ "index.html": "<p></p>", "z.js": "", "a.js": "" }, "index.html")).toBe(
      "a.js",
    );
    expect(
      searchableFiles({ "b.js": "", "a.mjs": "", "x.css": "", "i.html": "<script>1</script>" }),
    ).toEqual(["a.mjs", "b.js", "i.html"]);
    expect(inlineScripts('<script src="a.js"></script><script>x()</script>')).toBe("x()");
    expect(syntaxErrorOf("const = 1")).toMatchObject({ line: 1 });
    expect(syntaxErrorOf("const a = 1")).toBeNull();
  });
});

describe("noHardcode", () => {
  const base = {
    type: "noHardcode",
    name: "total",
    mustDeriveFrom: ["price", "count"],
    message: "Work total out from price and count.",
  } as const;
  const run = (source: string) =>
    runTask(createVmSandbox("console"), req({ "main.js": source }), [CheckSchema.parse(base)]);

  it("passes when the value follows its sources", async () => {
    const r = await run("const price = 4;\nconst count = 3;\nconst total = price * count;\n");
    expect(r.pass).toBe(true);
  });

  it("fails with the evidence when the value is typed in", async () => {
    const r = await run("const price = 4;\nconst count = 3;\nconst total = 12;\n");
    expect(r.firstFailure?.message).toBe(
      "Work total out from price and count. Found: `total` stayed 12 even when `price` changed from 4 to 9 and `count` changed from 3 to 7.",
    );
  });

  it("explains missing or non-literal sources and missing results", async () => {
    expect((await run("const count = 3;\nconst total = 12;\n")).firstFailure?.message).toContain(
      "there is no variable called `price`",
    );
    expect(
      (await run("const price = Math.max(1, 2);\nconst count = 3;\nconst total = price;\n"))
        .firstFailure?.message,
    ).toContain("`price` is not set to a plain value");
    expect((await run("const price = 4;\nconst count = 3;\n")).firstFailure?.message).toContain(
      "no top-level variable called `total`",
    );
    expect(
      (
        await run(
          "const price = 4;\nconst count = 3;\nif (price !== 4) throw new Error('changed');\nconst total = price * count;\n",
        )
      ).firstFailure?.message,
    ).toContain("the program stopped");
  });

  it("changes strings, booleans, negatives, templates and arrays", () => {
    const init = (src: string) => {
      const ast = parseSource(`const v = ${src};`)!;
      const decl = ast.body[0] as unknown as {
        declarations: { init: Parameters<typeof mutateInitializer>[0] }[];
      };
      return mutateInitializer(decl.declarations[0]!.init);
    };
    expect(init('"Ada"')).toEqual({ from: '"Ada"', to: '"AdaQ"' });
    expect(init("true")).toEqual({ from: "true", to: "false" });
    expect(init("-2")).toEqual({ from: "-2", to: "-5" });
    expect(init("0")).toEqual({ from: "0", to: "7" });
    expect(init("`hi`")).toEqual({ from: "`hi`", to: "`hiQ`" });
    expect(init("[1, 2]")).toEqual({ from: "[1, 2]", to: "[3, 5]" });
    expect(init("null")).toBeUndefined();
    expect(init("`a${b}`")).toBeUndefined();
    expect(init("[...a]")).toBeUndefined();
    expect(init("!a")).toBeUndefined();
  });

  it("compares against a re-run with the same sandbox and leaves calls working afterwards", async () => {
    const sandbox = new FakeSandbox("console", (r) => ({
      globals: { total: sv(r.files["main.js"]!.includes("price = 9") ? 18 : 8), price: sv(4) },
    }));
    const check = CheckSchema.parse({ ...base, mustDeriveFrom: ["price"] });
    const r = await runTask(
      sandbox,
      req({ "main.js": "const price = 4;\nconst total = price * 2;\n" }),
      [check],
    );
    expect(r.pass).toBe(true);
    expect(sandbox.runs).toHaveLength(2);
    expect(sandbox.runs[1]!.files["main.js"]).toContain("price = 9");
  });
});
