/**
 * Content tooling pass 3 (validator side): links inside code are not links, and glossary terms
 * with `commonWord: true` are left out of coverage matching.
 */
import { describe, expect, it } from "vitest";
import type { ContentIssue } from "@/lib/content/core";
import { stripMarkdownCode } from "@/lib/content/markdown-code";
import { checkReferences } from "@/lib/content/references";
import { checkGlossaryCoverage } from "@/lib/content/standards";
import { loadTree } from "../fixtures/content-tree";

const linkIssues = (issues: ContentIssue[]) =>
  issues.filter((i) => i.message.startsWith("internal link"));

describe("stripMarkdownCode", () => {
  it("blanks inline code spans and fenced blocks, keeping positions and line breaks", () => {
    const text = 'See `<a href="/about">` and [home](/).\n```html\n<a href="/x">x</a>\n```\nend';
    const out = stripMarkdownCode(text);
    expect(out).toHaveLength(text.length);
    expect(out.split("\n")).toHaveLength(text.split("\n").length);
    expect(out).not.toContain('href="/about"');
    expect(out).not.toContain('href="/x"');
    expect(out).toContain("[home](/)");
    expect(out.endsWith("end")).toBe(true);
  });

  it("matches backtick runs of the same length and leaves unmatched backticks alone", () => {
    const span = "``a ` [b](/b) ``";
    expect(stripMarkdownCode(`${span}, [c](/c)`)).toBe(`${" ".repeat(span.length)}, [c](/c)`);
    expect(stripMarkdownCode("a ` lone [b](/b)")).toBe("a ` lone [b](/b)");
    expect(stripMarkdownCode("`one\n\ntwo` [x](/x)")).toBe("`one\n\ntwo` [x](/x)");
    expect(stripMarkdownCode("~~~\n](/a)\n~~~~\n](/b)")).toBe("   \n     \n    \n](/b)");
    // An unclosed fence runs to the end, as in CommonMark.
    expect(stripMarkdownCode("```\n](/a)")).toBe("   \n     ");
  });
});

describe("link checker ignores links inside code", () => {
  it("reports prose links but not code examples", async () => {
    const { content, sources } = await loadTree("tests/fixtures/content", { standards: false });
    const lesson = content.lessons[0]!;
    const section = lesson.sections.find((s) => s.kind === "explain");
    if (!section || section.kind !== "explain") throw new Error("fixture changed");
    section.body = [
      'Inline: `<a href="/about">About</a>` and ``[home](/home)``.',
      "",
      "```html",
      '<a href="/contact">Contact</a>',
      "[docs](/docs)",
      "```",
      "",
      "A real one: [broken](/nowhere).",
    ].join("\n");
    const issues = linkIssues(checkReferences(content, sources));
    expect(issues.map((i) => i.message)).toEqual(['internal link "/nowhere" does not resolve']);
  });
});

describe("glossary commonWord", () => {
  it("leaves terms marked commonWord out of coverage matching", async () => {
    const { content, sources } = await loadTree("tests/fixtures/content-broken/glossary-unlisted", {
      standards: false,
    });
    const before = checkGlossaryCoverage(content, sources).map((i) => i.message);
    expect(before.some((m) => m.includes('glossary term "variable"'))).toBe(true);
    content.glossary.find((t) => t.slug === "variable")!.commonWord = true;
    const after = checkGlossaryCoverage(content, sources).map((i) => i.message);
    expect(after.some((m) => m.includes('glossary term "variable"'))).toBe(false);
    expect(after).toHaveLength(before.length - 1);
  });
});
