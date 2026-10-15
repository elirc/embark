/**
 * Content tooling pass 4 (validator side): code-shaped `[a.b](c)` is text, not a link (renderer
 * and validator agree); unknown `structure` keywords and bad hoist/chart predicate args are
 * authoring errors; the registry is written atomically and judged stale by its module list; the
 * validator script prints each issue once.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ContentIssue } from "@/lib/content/core";
import { discoverContent, registrySource } from "@/lib/content/discover";
import {
  REGISTRY_FILE,
  registryEntries,
  sameEntries,
  syncRegistry,
  writeFileAtomic,
} from "@/lib/content/registry-sync";
import type { Check } from "@/lib/content/schemas";
import {
  checkCheckDefinitions,
  checkInlineMarkdown,
  hintLooksLikeCode,
} from "@/lib/content/standards";
import { isCodeLikeLink, markdownLinks } from "@/lib/mdx/code-like-link";
import { looksLikeCode, renderInline } from "@/lib/mdx/inline";
import { dedupeIssues } from "@/lib/content/issues";
import { loadTree } from "../fixtures/content-tree";

describe("code-shaped links", () => {
  it("tells code from links by target and text", () => {
    expect(isCodeLikeLink("Symbol.toPrimitive", "hint")).toBe(true);
    expect(isCodeLikeLink("fn(1)", "x")).toBe(true);
    expect(isCodeLikeLink("list.0", "value")).toBe(true);
    expect(isCodeLikeLink("return value", "/reference/return-value")).toBe(false);
    expect(isCodeLikeLink("a.b", "/reference/a")).toBe(false);
    expect(isCodeLikeLink("docs", "https://example.com")).toBe(false);
    expect(isCodeLikeLink("docs", "http://example.com/x")).toBe(false);
    expect(isCodeLikeLink("here", "nowhere")).toBe(false); // plain text, still reported
    expect(markdownLinks("[Symbol.toPrimitive](hint) and [a](/a) and [b](c)")).toEqual([
      { text: "a", target: "/a", raw: "[a](/a)" },
      { text: "b", target: "c", raw: "[b](c)" },
    ]);
  });

  it("renders as plain text in the hint renderer and counts as code for code-shaped hints", () => {
    render(<p data-testid="out">{renderInline("Use `obj`[Symbol.toPrimitive](hint) here.")}</p>);
    const out = screen.getByTestId("out");
    expect(out.querySelector("a")).toBeNull();
    expect(out.textContent).toBe("Use obj[Symbol.toPrimitive](hint) here.");
    for (const hint of [
      "money[Symbol.toPrimitive](hint);",
      "return this[Symbol.toPrimitive](hint);\nnext line",
      "See [the docs](/reference/symbol).",
      "handlers[0](event)",
    ]) {
      expect([hint, hintLooksLikeCode(hint)]).toEqual([hint, looksLikeCode(hint)]);
    }
    expect(looksLikeCode("money[Symbol.toPrimitive](hint);")).toBe(true);
    expect(looksLikeCode("See [the docs](/reference/symbol).")).toBe(false);
  });

  it("is not a broken link for the validator, while real plain-text links get a clearer message", async () => {
    const { content, sources } = await loadTree("tests/fixtures/content", { standards: false });
    const lesson = content.lessons[0]!;
    const section = lesson.sections.find((s) => s.kind === "exercise");
    if (!section || section.kind !== "exercise") throw new Error("fixture changed");
    section.exercise.hints = [
      "Call [Symbol.toPrimitive](hint) on the object to convert it.",
      "Read [the guide](guide) first.",
      "Read [the guide](/reference/variable) first.",
    ];
    const messages = checkInlineMarkdown(content, sources).map((i) => i.message);
    expect(messages).toEqual([
      'link "guide" renders as plain text: internal links start with "/" (e.g. /reference/variable); if [the guide](guide) is code, wrap it in backticks',
    ]);
  });
});

describe("check definitions: keywords and chart predicates", () => {
  async function withCheck(check: Check): Promise<string[]> {
    const { content, sources } = await loadTree("tests/fixtures/content", { standards: false });
    const lesson = content.lessons[0]!;
    const section = lesson.sections.find((s) => s.kind === "exercise" && "checks" in s.exercise);
    if (!section || section.kind !== "exercise" || !("checks" in section.exercise)) {
      throw new Error("fixture changed");
    }
    (section.exercise.checks as Check[]).push(check);
    return checkCheckDefinitions(content, sources).map((i) => i.message);
  }

  it("rejects a structure keyword the checker does not know, and accepts the known ones", async () => {
    const unknown = await withCheck({
      type: "structure",
      rule: "contains",
      construct: { is: "keyword", name: "getter" },
      message: "m",
    });
    expect(unknown).toHaveLength(1);
    expect(unknown[0]).toMatch(
      /^"getter" is not a structure keyword the checker knows \(keywords: await async .* or an operator such as === or \+=\)$/,
    );
    for (const name of ["static", "#private", "get", "yield*", "===", "??="]) {
      expect(
        await withCheck({
          type: "structure",
          rule: "contains",
          construct: { is: "keyword", name },
          message: "m",
        }),
      ).toEqual([]);
    }
  });

  it("validates hoist/chart predicate args up front", async () => {
    const chart = (predicate: string, args: unknown[], helper = "hoist/chart") =>
      withCheck({
        type: "helperCalls",
        helper: helper as "hoist/chart",
        predicate,
        args,
        order: "inOrder",
        message: "m",
      });
    expect(await chart("chartShows", [{ Mon: 3 }, { title: "Rain" }])).toEqual([]);
    expect(await chart("chartShows", [null, { title: "Rain" }])).toEqual([]);
    expect(await chart("chartShows", [[1, 2, 3]])).toEqual([]);
    expect(await chart("chartShows", [])).toEqual([]);
    expect(await chart("chartShows", [{ Mon: 3 }, "Rain"])).toEqual([
      'the second argument of chartShows must be an options object such as { title: "Rain" }',
    ]);
    expect(await chart("chartShows", ["Mon"])).toEqual([
      "chartShows needs args [data, options?]: data is the chart's data (an object or array) or null to skip it",
    ]);
    expect(await chart("chartSeries", ["bar", 2])).toEqual([]);
    expect(await chart("chartSeries", ["pie"])).toEqual([
      'chartSeries needs args ["bar" | "line" | "any", min?]',
    ]);
    expect(await chart("chartSeries", ["any", 0])).toEqual([
      "chartSeries takes an optional minimum series count of 1 or more",
    ]);
    expect(await chart("chartShows", [null], "hoist/pen")).toEqual([
      'predicate "chartShows" reads hoist/chart calls; set helper: "hoist/chart"',
    ]);
  });
});

describe("registry sync", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
  });

  function tempRepo(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-registry-"));
    roots.push(root);
    fs.mkdirSync(path.join(root, "content", "glossary"), { recursive: true });
    fs.mkdirSync(path.join(root, "lib", "content"), { recursive: true });
    fs.writeFileSync(path.join(root, "content", "glossary", "alpha.ts"), "export default {};\n");
    fs.writeFileSync(path.join(root, "content", "glossary", "beta.ts"), "export default {};\n");
    return root;
  }

  it("reads back the modules a generated registry declares", () => {
    const { entries } = discoverContent(path.join(tempRepo(), "content"));
    const source = registrySource(entries);
    expect(registryEntries(source)).toEqual(entries);
    expect(registryEntries(registrySource([]))).toEqual([]);
    // A half-written file (cut inside the list, or missing an import) is not a registry.
    expect(registryEntries(source.slice(0, source.lastIndexOf("\n  {")))).toBeNull();
    expect(
      registryEntries(source.replace("import * as m1 from", "import * as mX from")),
    ).toBeNull();
    expect(registryEntries("")).toBeNull();
    expect(sameEntries(entries, [...entries].reverse())).toBe(false);
    expect(
      sameEntries(
        entries,
        entries.map((e) => ({ ...e })),
      ),
    ).toBe(true);
  });

  it("judges staleness by the module list, not by formatting or mtimes, and writes atomically", () => {
    const root = tempRepo();
    const target = path.join(root, REGISTRY_FILE);
    expect(syncRegistry({ repoRoot: root })).toMatchObject({ changed: true, entries: 2 });
    const written = fs.readFileSync(target, "utf8");
    expect(syncRegistry({ repoRoot: root })).toMatchObject({ changed: false });

    // Reformatted (CRLF, trailing comma removed, a comment added): the same modules, so current.
    fs.writeFileSync(
      target,
      `// formatted by hand\n${written.replace(/\n/g, "\r\n").replace("m1 },\r\n];", "m1 }\r\n];")}`,
    );
    expect(syncRegistry({ repoRoot: root, check: true })).toMatchObject({ changed: false });

    // A module added on disk, and a half-written file, are stale and get rewritten.
    fs.writeFileSync(path.join(root, "content", "glossary", "gamma.ts"), "export default {};\n");
    expect(syncRegistry({ repoRoot: root })).toMatchObject({ changed: true, entries: 3 });
    expect(registryEntries(fs.readFileSync(target, "utf8"))).toHaveLength(3);
    fs.writeFileSync(target, written.slice(0, 80));
    expect(syncRegistry({ repoRoot: root, check: true })).toMatchObject({ changed: true });
    expect(syncRegistry({ repoRoot: root })).toMatchObject({ changed: true });
    expect(registryEntries(fs.readFileSync(target, "utf8"))).toHaveLength(3);

    // No temp files are left behind.
    expect(fs.readdirSync(path.dirname(target))).toEqual(["registry.generated.ts"]);
    writeFileAtomic(target, "x");
    expect(fs.readFileSync(target, "utf8")).toBe("x");
    expect(fs.readdirSync(path.dirname(target))).toEqual(["registry.generated.ts"]);
  });
});

describe("validator output", () => {
  it("prints each issue once", () => {
    const issue = (message: string, at?: string): ContentIssue => ({
      file: "tracks/a/lessons/b/lesson.ts",
      at,
      message,
      severity: "error",
    });
    const list = [issue("x", "a"), issue("x", "a"), issue("x"), issue("y", "a"), issue("x", "a")];
    expect(dedupeIssues(list)).toEqual([issue("x", "a"), issue("x"), issue("y", "a")]);
    expect(dedupeIssues([{ ...issue("x"), severity: "warning" }, issue("x")])).toHaveLength(2);
  });
});
