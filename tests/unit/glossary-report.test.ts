// @vitest-environment node
/** `npm run glossary:check` (lib/content/glossary-report.ts) on the fixture trees. */
import { describe, expect, it } from "vitest";
import { formatGlossaryReport, glossaryReport } from "@/lib/content/glossary-report";
import { loadTree } from "../fixtures/content-tree";

const BROKEN = "tests/fixtures/content-broken";
const SAMPLE = "tests/fixtures/content";

describe("glossary report", () => {
  it("is clean for consistent content", async () => {
    const { content, sources } = await loadTree(SAMPLE, { standards: false });
    const report = glossaryReport(content, sources);
    expect(report).toEqual({ missingTerms: [], danglingLessons: [] });
    expect(formatGlossaryReport(report)).toBe(
      "missing glossary terms: none\n\nterms whose lessons are missing: none",
    );
  });

  it("lists a missing term from a glossary list and a prose link, once per place", async () => {
    const { content, sources } = await loadTree(`${BROKEN}/dangling-glossary`, {
      standards: false,
    });
    expect(glossaryReport(content, sources).missingTerms).toEqual([
      {
        slug: "identifier",
        referencedFrom: [
          { file: "tracks/broken/lessons/names/lesson.ts", at: "glossary.0" },
          { file: "tracks/broken/lessons/names/lesson.ts", at: "sections.0.body" },
        ],
      },
    ]);
  });

  it("finds missing terms linked from hints, and ignores cheat sheet links", async () => {
    const { content, sources } = await loadTree(`${BROKEN}/hint-link-dangling`, {
      standards: false,
    });
    const report = glossaryReport(content, sources);
    expect(report.missingTerms).toEqual([
      {
        slug: "string-literal",
        referencedFrom: [
          { file: "tracks/broken/lessons/greet/lesson.ts", at: "sections.0.exercise.hints.1" },
        ],
      },
    ]);
    content.cheatsheets.push({ slug: "string-literal", track: "broken", body: "" } as never);
    expect(glossaryReport(content, sources).missingTerms).toEqual([]);
  });

  it("lists terms whose lessons do not exist, noting lesson files that do not load", async () => {
    const { content, sources } = await loadTree(SAMPLE, { standards: false });
    content.glossary[0]!.lessons.push("sample-track/ghost", "sample-track/broken");
    const report = glossaryReport(content, sources, [
      "tracks/sample-track/lessons/broken/lesson.ts",
    ]);
    expect(report.danglingLessons).toEqual([
      {
        term: "variable",
        file: "glossary/variable.ts",
        at: "lessons.1",
        lesson: "sample-track/ghost",
        fileExists: false,
      },
      {
        term: "variable",
        file: "glossary/variable.ts",
        at: "lessons.2",
        lesson: "sample-track/broken",
        fileExists: true,
      },
    ]);
    expect(formatGlossaryReport(report)).toContain(
      'content/glossary/variable.ts @ lessons.2: lesson "sample-track/broken" not found (the lesson file exists but does not load yet)',
    );
  });
});
