// @vitest-environment node
import { describe, expect, it } from "vitest";
import { linkProgram, parseModule } from "@/lib/runner/linker";
import { prepareRun } from "@/lib/runner/prepare";
import { resolveSpecifier, joinPath, dirname } from "@/lib/runner/paths";
import type { PreparedProgram } from "@/lib/runner/program";

const entry = (files: Record<string, string>, id = "main.js") =>
  linkProgram([{ id, file: id, code: files[id]! }], files);

function placeholders(program: PreparedProgram, id: string): string[] {
  const m = program.modules.find((x) => x.id === id)!;
  return m.links.map((l) => m.code.slice(l.start, l.end));
}

describe("module linker", () => {
  it("orders modules dependencies first and links each specifier", () => {
    const files = {
      "main.js":
        'import { a } from "./a.js";\nimport { b } from "./lib/b.js";\nconsole.log(a, b);\n',
      "a.js": 'import { c } from "./lib/c.js";\nexport const a = c + 1;\n',
      "lib/b.js": 'export { c as b } from "./c.js";\n',
      "lib/c.js": "export const c = 1;\n",
    };
    const program = entry(files);
    expect(program.errors).toEqual([]);
    expect(program.modules.map((m) => m.id)).toEqual(["lib/c.js", "a.js", "lib/b.js", "main.js"]);
    expect(program.entries).toEqual(["main.js"]);
    expect(placeholders(program, "main.js")).toEqual(['"@hoist:a.js"', '"@hoist:lib/b.js"']);
    expect(placeholders(program, "lib/b.js")).toEqual(['"@hoist:lib/c.js"']);
    const main = program.modules.find((m) => m.id === "main.js")!;
    expect(main.links.map((l) => l.kind)).toEqual(["module", "module"]);
    // Line count is preserved and each link's edit is recorded.
    expect(main.code.split("\n")).toHaveLength(files["main.js"].split("\n").length);
    for (const link of main.links) expect(main.edits[link.edit]![1]).toBeGreaterThan(0);
  });

  it("registers top-level bindings only in entry modules", () => {
    const program = entry({
      "main.js": 'import { x } from "./x.js";\nconst total = x;\n',
      "x.js": "export const x = 2;\n",
    });
    const main = program.modules.find((m) => m.id === "main.js")!;
    const dep = program.modules.find((m) => m.id === "x.js")!;
    expect(main.code.startsWith('__hoist$bind("main.js",{total:()=>total});')).toBe(true);
    expect(dep.code).not.toContain("__hoist$bind");
  });

  it("links hoist/ helpers and checks their exports", () => {
    const ok = entry({
      "main.js": 'import { move, turn } from "hoist/pen";\nimport pen from "hoist/pen";\n',
    });
    expect(ok.errors).toEqual([]);
    expect(ok.modules[0]!.links.map((l) => [l.kind, l.target])).toEqual([
      ["helper", "hoist/pen"],
      ["helper", "hoist/pen"],
    ]);
    const bad = entry({ "main.js": 'import { draw } from "hoist/pen";\n' });
    expect(bad.errors[0]).toMatchObject({
      name: "SyntaxError",
      file: "main.js",
      line: 1,
      column: 10,
    });
    expect(bad.errors[0]!.message).toContain('"hoist/pen" does not export anything called "draw"');
    const unknown = entry({ "main.js": 'import { x } from "hoist/paint";\n' });
    expect(unknown.errors[0]!.message).toContain('There is no helper called "hoist/paint"');
  });

  it("reports bare, URL, missing and non-JS imports with friendly messages", () => {
    const cases: [string, RegExp][] = [
      ['import _ from "lodash";', /it is a package\. Hoist can only import your own files/],
      ['import x from "https://cdn.example.com/x.js";', /it is a web address/],
      ['import x from "./missing.js";', /Cannot find the file "\.\/missing\.js"/],
      ['import x from "./util";', /Did you mean "\.\/util\.js"\?/],
      ['import x from "../outside.js";', /points outside your project/],
      ['import x from "./data.json";', /not a JavaScript file/],
    ];
    for (const [line, message] of cases) {
      const program = entry({
        "main.js": `${line}\n`,
        "util.js": "export default 1;\n",
        "data.json": "{}",
      });
      expect(program.errors, line).toHaveLength(1);
      expect(program.errors[0]).toMatchObject({
        kind: "syntax",
        name: "ImportError",
        file: "main.js",
        line: 1,
      });
      expect(program.errors[0]!.message).toMatch(message);
      expect(program.modules).toEqual([]);
    }
  });

  it("detects an import cycle and names the circle", () => {
    const program = entry({
      "main.js": 'import "./a.js";\n',
      "a.js": 'import { b } from "./b.js";\nexport const a = 1;\n',
      "b.js": '\nimport { a } from "./a.js";\nexport const b = 2;\n',
    });
    expect(program.errors).toHaveLength(1);
    expect(program.errors[0]!.message).toContain("a.js → b.js → a.js");
    expect(program.errors[0]).toMatchObject({ file: "a.js", line: 1 });
  });

  it("checks named, default and re-exported names", () => {
    const files = {
      "main.js":
        'import def, { one, two, three, ns } from "./re.js";\nimport { four } from "./re.js";\n',
      "re.js":
        'export * from "./nums.js";\nexport * as ns from "./nums.js";\nexport { default } from "./nums.js";\nexport { one as three } from "./nums.js";\n',
      "nums.js":
        'export const one = 1, two = 2;\nexport default 0;\nexport function five() {}\nexport class Six {}\nexport { one as "str name" };\n',
    };
    const program = entry(files);
    expect(program.errors).toHaveLength(1);
    expect(program.errors[0]).toMatchObject({ line: 2, column: 10 });
    expect(program.errors[0]!.message).toBe(
      '"./re.js" does not export anything called "four". It exports: ns, three, one, two, five, Six, str name.',
    );
    const noDefault = entry({ "main.js": 'import x from "./n.js";\n', "n.js": "const a = 1;\n" });
    expect(noDefault.errors[0]!.message).toBe(
      '"./n.js" does not export a default export. It has no named exports.',
    );
    const badReexport = entry({
      "main.js": 'export { nope } from "./n.js";\n',
      "n.js": "export const a = 1;\n",
    });
    expect(badReexport.errors[0]!.message).toContain('anything called "nope"');
  });

  it("links literal dynamic imports and rewrites every import() to the runtime resolver", () => {
    const program = entry({
      "main.js":
        'const name = "./b.js";\nconst a = await import("./a.js");\nconst b = await import(name);\n',
      "a.js": "export const a = 1;\n",
      "b.js": 'import("./main.js");\nexport const b = 2;\n',
    });
    expect(program.errors).toEqual([]);
    expect(program.modules.map((m) => m.id).sort()).toEqual(["a.js", "main.js"]);
    const main = program.modules.find((m) => m.id === "main.js")!;
    expect(main.code).toContain('await __hoist$imp("main.js")("./a.js")');
    expect(main.code).toContain('await __hoist$imp("main.js")(name)');
    expect(main.links).toEqual([]);
  });

  it("reports syntax errors with file, line and column", () => {
    const program = entry({
      "main.js": 'import { x } from "./x.js";\nconsole.log(x);\n',
      "x.js": "export const x = ;\n",
    });
    expect(program.errors).toEqual([
      {
        kind: "syntax",
        name: "SyntaxError",
        message: "Unexpected token",
        file: "x.js",
        line: 1,
        column: 18,
      },
    ]);
    expect(parseModule("let = ;", "a.js").error).toMatchObject({ file: "a.js", line: 1 });
  });
});

describe("prepareRun", () => {
  it("console and canvas modes run the entry file", () => {
    const run = prepareRun({
      mode: "canvas",
      entry: "main.js",
      files: { "main.js": "let a = 1;\n" },
    });
    expect(run.program.entries).toEqual(["main.js"]);
    expect(run.html).toBeUndefined();
  });

  it("dom mode runs the page's scripts in order, inline ones padded to their HTML position", () => {
    const html =
      '<!DOCTYPE html>\n<body>\n  <script src="a.js"></script>\n  <script>let inline = 1;</script>\n  <script type="module" src="./a.js"></script>\n</body>\n';
    const run = prepareRun({
      mode: "dom",
      entry: "index.html",
      files: { "index.html": html, "a.js": "export const a = 1;\n" },
    });
    expect(run.program.errors).toEqual([]);
    expect(run.program.entries).toEqual(["a.js", "index.html#1"]);
    const inline = run.program.modules.find((m) => m.id === "index.html#1")!;
    expect(inline.file).toBe("index.html");
    expect(inline.code.split("\n")).toHaveLength(4);
    expect(inline.code.split("\n")[0]).toBe('__hoist$bind("index.html#1",{inline:()=>inline});');
    expect(inline.code.split("\n")[3]).toBe("          let inline = 1;");
    expect(run.html).not.toContain("<script");
  });

  it("dom mode reports a missing or remote script and a missing stylesheet", () => {
    const missing = prepareRun({
      mode: "dom",
      entry: "index.html",
      files: {
        "index.html": '<link rel="stylesheet" href="nope.css">\n<script src="gone.js"></script>',
      },
    });
    expect(missing.program.errors[0]).toMatchObject({
      file: "index.html",
      line: 2,
      name: "ImportError",
    });
    expect(missing.html).toBeDefined();
    const remote = prepareRun({
      mode: "dom",
      entry: "index.html",
      files: { "index.html": '<link rel="stylesheet" href="https://x.test/a.css"><p>hi</p>' },
    });
    expect(remote.program.errors).toEqual([]);
    expect(remote.program.warnings[0]!.message).toContain("cannot load files from the internet");
  });

  it("dom mode with a .js entry runs it on an empty page", () => {
    const run = prepareRun({ mode: "dom", entry: "main.js", files: { "main.js": "1;\n" } });
    expect(run.program.entries).toEqual(["main.js"]);
    expect(run.html).toContain("<body>");
  });

  it("reports a missing entry and an HTML entry outside dom mode", () => {
    expect(
      prepareRun({ mode: "console", entry: "main.js", files: {} }).program.errors[0]!.message,
    ).toContain('"main.js" does not exist');
    expect(
      prepareRun({ mode: "console", entry: "index.html", files: { "index.html": "" } }).program
        .errors[0]!.message,
    ).toContain("is a web page");
  });
});

describe("paths", () => {
  it("joins and resolves", () => {
    expect(dirname("a/b/c.js")).toBe("a/b");
    expect(dirname("c.js")).toBe("");
    expect(joinPath("a/b", "../c.js")).toBe("a/c.js");
    expect(joinPath("a", "./b/./c.js")).toBe("a/b/c.js");
    expect(joinPath("a", "/root.js")).toBe("root.js");
    expect(joinPath("", "../x.js")).toBeNull();
    const exists = (p: string) => ["lib/x.js"].includes(p);
    expect(resolveSpecifier("./x.js", "lib/main.js", exists)).toEqual({
      kind: "file",
      path: "lib/x.js",
    });
    expect(resolveSpecifier("hoist/grid", "main.js", exists)).toEqual({
      kind: "helper",
      name: "hoist/grid",
    });
    expect(resolveSpecifier("/", "main.js", exists)).toMatchObject({ kind: "error" });
  });
});
