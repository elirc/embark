// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parse } from "acorn";
import { processHtml } from "@/lib/runner/html";
import { bindingRegistration, topLevelBindings } from "@/lib/runner/globals";
import { buildSrcdoc, escapeScript, SANDBOX_ATTRIBUTE, SANDBOX_CSP } from "@/lib/runner/srcdoc";

const ast = (code: string) => parse(code, { ecmaVersion: "latest", sourceType: "module" });

describe("top-level bindings", () => {
  it("finds let, const, var, function and class names, including destructuring", () => {
    const code = [
      "let a = 1, b;",
      "const { c, d: e, f = 2, ...g } = {};",
      "var [h, , [i], j = 3, ...k] = [];",
      "function l() {}",
      "async function* m() {}",
      "class N {}",
      "export const o = 1;",
      "export function p() {}",
      "export default function q() {}",
      "export class R {}",
      "import { s } from './s.js';",
      "if (true) { let notTop = 1; }",
      "function inner() { const nested = 1; }",
      "let a2 = 1; var a2b; let a2c;",
    ].join("\n");
    expect(topLevelBindings(ast(code))).toEqual([
      "a",
      "b",
      "c",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
      "k",
      "l",
      "m",
      "N",
      "o",
      "p",
      "q",
      "R",
      "inner",
      "a2",
      "a2b",
      "a2c",
    ]);
  });

  it("skips anonymous default exports and builds a registration", () => {
    expect(topLevelBindings(ast("export default function () {}"))).toEqual([]);
    expect(topLevelBindings(ast("export default class {}"))).toEqual([]);
    expect(topLevelBindings(ast("export default 42;"))).toEqual([]);
    expect(bindingRegistration("main.js", ["a", "b"])).toBe(
      '__hoist$bind("main.js",{a:()=>a,b:()=>b});',
    );
    expect(bindingRegistration("x.js", [])).toBe('__hoist$bind("x.js",{});');
  });
});

describe("processHtml", () => {
  const files = {
    "main.js": "",
    "lib/b.js": "",
    "style.css": "body { color: red; }</style>",
    "pages/x.css": "p{}",
  };

  it("extracts scripts in order and strips them from the page", () => {
    const html = [
      "<!DOCTYPE html>",
      "<html><head>",
      '<script src="main.js"></script>',
      '<!-- <script src="commented.js"></script> -->',
      '<script type="text/template"><b>keep me</b></script>',
      "</head><body>",
      "  <script>",
      "    let x = 1;",
      "  </script>",
      "<SCRIPT TYPE='module' SRC='./lib/b.js'></SCRIPT>",
      "</body></html>",
    ].join("\n");
    const out = processHtml(html, "index.html", files);
    expect(out.errors).toEqual([]);
    expect(out.scripts).toEqual([
      { kind: "file", path: "main.js", line: 3 },
      {
        kind: "inline",
        index: 1,
        code: "\n\n\n\n\n\n" + " ".repeat(10) + "\n    let x = 1;\n  ",
        line: 7,
      },
      { kind: "file", path: "lib/b.js", line: 10 },
    ]);
    expect(out.html).toContain('<!-- <script src="commented.js"></script> -->');
    expect(out.html).toContain('<script type="text/template"><b>keep me</b></script>');
    expect(out.html).not.toContain("main.js");
    expect(out.html).not.toContain("let x");
  });

  it("inlines stylesheets, warns about missing ones and removes refresh and base", () => {
    const html =
      '<link rel="stylesheet" href="style.css"><link rel="icon" href="x.ico"><link href="missing.css" rel="preload stylesheet">' +
      '<link rel=stylesheet href=https://cdn.test/a.css><meta http-equiv="refresh" content="0;url=/x"><meta charset="utf-8"><base href="/">';
    const out = processHtml(html, "index.html", files);
    expect(out.html).toContain(
      '<style data-hoist-file="style.css">body { color: red; }<\\/style></style>',
    );
    expect(out.html).toContain('<link rel="icon" href="x.ico">');
    expect(out.html).toContain('<meta charset="utf-8">');
    expect(out.html).not.toContain("refresh");
    expect(out.html).not.toContain("<base");
    expect(out.warnings.map((w) => w.message)).toEqual([
      'index.html links to "missing.css", which is not in your project, so no styles were loaded from it.',
      'index.html links to "https://cdn.test/a.css". Hoist cannot load files from the internet, so it was skipped.',
    ]);
  });

  it("resolves paths relative to the page and reports missing or remote scripts", () => {
    const nested = processHtml(
      '<link rel="stylesheet" href="x.css"><script src="../main.js"></script>',
      "pages/index.html",
      files,
    );
    expect(nested.scripts).toEqual([{ kind: "file", path: "main.js", line: 1 }]);
    expect(nested.html).toContain('data-hoist-file="pages/x.css"');
    const bad = processHtml(
      '<script src="https://cdn.test/x.js"></script>\n<script src="nope.js"></script>',
      "index.html",
      files,
    );
    expect(bad.errors).toEqual([
      {
        line: 1,
        message:
          'Cannot load the script "https://cdn.test/x.js". Hoist can only load your own files (like "main.js").',
      },
      { line: 2, message: 'Cannot find the script file "nope.js" in your project.' },
    ]);
  });
});

describe("sandbox frame document", () => {
  it("has a CSP that blocks all network access", () => {
    expect(SANDBOX_CSP).toContain("default-src 'none'");
    expect(SANDBOX_CSP).toContain("connect-src 'none'");
    expect(SANDBOX_CSP).toContain("form-action 'none'");
    expect(SANDBOX_CSP).toContain("script-src 'unsafe-inline' blob:");
    expect(SANDBOX_CSP).not.toMatch(/'self'|https?:|\*/);
    expect(SANDBOX_ATTRIBUTE.split(" ")).not.toContain("allow-same-origin");
  });

  it("puts the CSP first and inlines the runtime safely", () => {
    const doc = buildSrcdoc({ mode: "console", runtimeSource: 'var s = "</script><!--";' });
    expect(
      doc.startsWith('<!DOCTYPE html><html lang="en"><meta http-equiv="Content-Security-Policy"'),
    ).toBe(true);
    expect(doc).toContain('var s = "<\\/script><\\!--";');
    expect(doc).toContain(
      '<script type="application/json" id="hoist-config" data-hoist-runtime>{"mode":"console"}</script>',
    );
    expect(escapeScript("</SCRIPT>")).toBe("<\\/SCRIPT>");
  });

  it("builds a canvas stage and a learner page", () => {
    const canvas = buildSrcdoc({ mode: "canvas", runtimeSource: "" });
    expect(canvas).toContain('<canvas id="hoist-stage"');
    expect(canvas).toContain('<div id="hoist-overlay">');
    const page = buildSrcdoc({
      mode: "dom",
      runtimeSource: "",
      html: '<!doctype html>\n<html lang="fr"><body>Hi</body></html>',
    });
    expect(page.startsWith("<!DOCTYPE html><meta http-equiv")).toBe(true);
    expect(page).toContain('\n<html lang="fr"><body>Hi</body></html>');
    expect(page.match(/<!doctype/gi)).toHaveLength(1);
    expect(buildSrcdoc({ mode: "dom", runtimeSource: "" })).toMatch(
      /data-hoist-runtime><\/script>$/,
    );
  });
});
