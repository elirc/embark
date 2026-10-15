/**
 * Validator checks added after track 1: inline Markdown in hints and quiz options, check
 * definitions (value paths, hoist/card predicate args) and glossary coverage warnings.
 */
import { describe, expect, it, vi } from "vitest";
import type { ContentIssue } from "@/lib/content/core";
import { CheckSchema, type Check } from "@/lib/content/schemas";
import {
  checkCheckDefinitions,
  checkGlossaryCoverage,
  checkInlineMarkdown,
  collectInlineText,
  hintLooksLikeCode,
  mentionsTerm,
} from "@/lib/content/standards";
import { looksLikeCode } from "@/lib/mdx/inline";
import { loadTree } from "../fixtures/content-tree";

const ROOT = "tests/fixtures/content-broken";
const describeIssues = (issues: ContentIssue[]) =>
  issues.map((i) => `${i.severity} ${i.file} @ ${i.at ?? "-"}: ${i.message}`);

// Content tooling pass 4: the real tree (tracks 9 to 11 included) takes well over the default
// 5 s to import the first time, so tests that load it get a longer limit.
vi.setConfig({ testTimeout: 60_000 });

describe("inline Markdown in hints and quiz options", () => {
  it("rejects a hint whose internal link does not resolve", async () => {
    const { content, sources, staticIssues } = await loadTree(`${ROOT}/hint-link-dangling`, {
      standards: false,
    });
    expect(staticIssues.filter((i) => i.severity === "error")).toEqual([]);
    expect(describeIssues(checkInlineMarkdown(content, sources))).toEqual([
      'error tracks/broken/lessons/greet/lesson.ts @ sections.0.exercise.hints.1: internal link "/reference/string-literal" does not resolve',
    ]);
  });

  it("rejects a quiz explanation whose link has no leading slash", async () => {
    const { content, sources } = await loadTree(`${ROOT}/option-link-relative`, {
      standards: false,
    });
    expect(describeIssues(checkInlineMarkdown(content, sources))).toEqual([
      'error tracks/broken/lessons/quizzed/lesson.ts @ quiz.0.options.1.explanation: link "lessons/broken/quizzed" renders as plain text: internal links start with "/" (e.g. /reference/variable); if [what a program is](lessons/broken/quizzed) is code, wrap it in backticks',
    ]);
  });

  it("finds broken link syntax and unclosed code spans, and skips code hints", async () => {
    const { content, sources } = await loadTree(`${ROOT}/hint-link-dangling`, {
      standards: false,
    });
    const section = content.lessons[0]!.sections[0]!;
    if (section.kind !== "exercise") throw new Error("fixture changed");
    section.exercise.hints = [
      "See [variable] (/reference/variable).",
      "See [variable](/reference/variable and more.",
      "Use `console.log to print.",
    ];
    expect(checkInlineMarkdown(content, sources).map((i) => [i.at, i.message])).toEqual([
      ["sections.0.exercise.hints.0", 'a space between "]" and "(" breaks a link'],
      ["sections.0.exercise.hints.1", 'a link is missing its closing ")"'],
      [
        "sections.0.exercise.hints.2",
        "has a backtick without its partner, so the code span is shown as plain text",
      ],
    ]);
    // Shown as a code block, so a lone backtick is fine there.
    section.exercise.hints = ["Use quotes.", "Use backticks.", "const s = `Hi ${name};"];
    expect(checkInlineMarkdown(content, sources)).toEqual([]);
  });

  it("collects hints, options, task text and check messages with precise paths", async () => {
    const { content } = await loadTree("content", { standards: false });
    const at = new Set(collectInlineText(content).map((t) => t.at.replace(/\d+/g, "N")));
    expect([...at]).toEqual(
      expect.arrayContaining([
        "sections.N.exercise.hints.N",
        "sections.N.exercise.checks.N.message",
        "quiz.N.options.N.text",
        "quiz.N.options.N.explanation",
        "steps.N.tasks.N.text",
        "steps.N.tasks.N.hints.N",
        "steps.N.tasks.N.checks.N.message",
      ]),
    );
  });

  it("decides what is code exactly as the hint panel does", () => {
    for (const hint of [
      'console.log("____, Ada");',
      "const total = _____;\nconsole.log(total);",
      "Math.round(x)",
      "See [a](/reference/a).",
      "Which function prints a line?",
      "Arguments are separated by commas;",
    ]) {
      expect(hintLooksLikeCode(hint)).toBe(looksLikeCode(hint));
    }
  });

  it("passes the real content", async () => {
    const { content, sources } = await loadTree("content", { standards: false });
    expect(checkInlineMarkdown(content, sources)).toEqual([]);
    expect(checkCheckDefinitions(content, sources)).toEqual([]);
  });
});

describe("check definitions", () => {
  it("rejects bad value paths and malformed hoist/card predicate args", async () => {
    const { content, sources } = await loadTree(`${ROOT}/hint-link-dangling`, {
      standards: false,
    });
    const section = content.lessons[0]!.sections[0]!;
    if (section.kind !== "exercise" || section.exercise.type !== "code") {
      throw new Error("fixture changed");
    }
    const card = (predicate: string, args: unknown[], helper = "hoist/card") =>
      CheckSchema.parse({ type: "helperCalls", helper, predicate, args, message: "Card." });
    section.exercise.checks = [
      CheckSchema.parse({ type: "value", name: "title.length", expected: 4, message: "x." }),
      CheckSchema.parse({ type: "value", name: "list[first]", expected: 1, message: "x." }),
      card("cardShows", [{ title: "Soup" }]),
      card("cardShows", ["Soup"]),
      card("cardShows", [{ title: "Soup" }, true]),
      card("cardFieldMatches", ["title", "("]),
      card("cardRendered", [0]),
      card("cardShows", [{ title: "Soup" }], "hoist/pen"),
    ] as Check[];
    expect(checkCheckDefinitions(content, sources).map((i) => [i.at, i.message])).toEqual([
      [
        "sections.0.exercise.checks.1",
        '"list[first]" is not a valid value path (use name, name.prop, name[0] or name["key"])',
      ],
      [
        "sections.0.exercise.checks.3",
        "cardShows needs args [{ field: value, ... }] (and optionally { any: true })",
      ],
      [
        "sections.0.exercise.checks.4",
        "the second argument of cardShows must be an options object such as { any: true }",
      ],
      [
        "sections.0.exercise.checks.5",
        'cardFieldMatches needs args ["field", "regular expression", flags?]',
      ],
      ["sections.0.exercise.checks.6", "cardRendered takes an optional minimum count of 1 or more"],
      [
        "sections.0.exercise.checks.7",
        'predicate "cardShows" reads hoist/card calls; set helper: "hoist/card"',
      ],
    ]);
  });
});

describe("glossary coverage (warnings)", () => {
  it("warns when prose uses a term that no lesson so far lists", async () => {
    const { content, sources } = await loadTree(`${ROOT}/glossary-unlisted`, {
      standards: false,
    });
    expect(describeIssues(checkGlossaryCoverage(content, sources))).toEqual([
      'warning tracks/broken/lessons/naming/lesson.ts @ glossary: the prose mentions "let" (glossary term "let"), but neither this lesson\'s glossary list nor an earlier lesson\'s includes it',
      'warning tracks/broken/lessons/naming/lesson.ts @ glossary: the prose mentions "Variable" (glossary term "variable"), but neither this lesson\'s glossary list nor an earlier lesson\'s includes it',
    ]);
    content.lessons[0]!.glossary = ["variable", "let"];
    expect(checkGlossaryCoverage(content, sources)).toEqual([]);
  });

  it("only warns; real content has no errors from it", async () => {
    const { content, sources } = await loadTree("content", { standards: false });
    const issues = checkGlossaryCoverage(content, sources);
    expect(issues.every((i) => i.severity === "warning" && i.at === "glossary")).toBe(true);
  });

  it("matches word titles loosely and code titles exactly", () => {
    expect(mentionsTerm("Programs keep values in variables.", "Variable")).toBe(true);
    expect(mentionsTerm("A `variable` holds a value.", "Variable")).toBe(false);
    expect(mentionsTerm("Let me show you.", "let")).toBe(false);
    expect(mentionsTerm("Write `let x = 1`.", "let")).toBe(true);
    expect(mentionsTerm("like in maths", "Math")).toBe(false);
    expect(mentionsTerm("Call `Math.round(2.5)`.", "Math")).toBe(true);
    expect(mentionsTerm("The console shows a SyntaxError.", "SyntaxError")).toBe(true);
    expect(mentionsTerm("Use the % operator for the remainder.", "Remainder (%)")).toBe(true);
    expect(mentionsTerm("```js\nconst total = 1;\n```", "const")).toBe(false);
    expect(mentionsTerm("See [it](/reference/variable).", "Variable")).toBe(false);
  });
});
