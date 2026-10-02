// @vitest-environment node
/**
 * Loads the fixture content tree in tests/fixtures/content (the same examples as
 * content/README.md) through discovery, the core loader and the reference checks.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { buildContent, type RegistryEntry } from "@/lib/content/core";
import { files, mdx, text } from "@/lib/content/define";
import { discoverContent, registrySource } from "@/lib/content/discover";
import { checkReferences } from "@/lib/content/references";
import { checkStandards, countWords } from "@/lib/content/standards";

const FIXTURE_ROOT = path.join(process.cwd(), "tests/fixtures/content");

async function loadFixture(): Promise<RegistryEntry[]> {
  const { entries, issues } = discoverContent(FIXTURE_ROOT);
  expect(issues).toEqual([]);
  return Promise.all(
    entries.map(async (e) => ({
      ...e,
      module: await import(/* @vite-ignore */ pathToFileURL(path.join(FIXTURE_ROOT, e.file)).href),
    })),
  );
}

describe("content loader", () => {
  it("discovers every kind of module by layout", () => {
    const { entries } = discoverContent(FIXTURE_ROOT);
    expect(entries.map((e) => e.kind).sort()).toEqual(
      ["challenge", "cheatsheet", "lesson", "project", "term", "track"].sort(),
    );
  });

  it("loads the fixture tree with no issues and resolves file references", async () => {
    const { content, issues, sources } = buildContent(await loadFixture(), FIXTURE_ROOT);
    expect(issues).toEqual([]);
    expect(checkReferences(content, sources)).toEqual([]);

    const lesson = content.lessons[0]!;
    const intro = lesson.sections[0]!;
    expect(intro.kind === "explain" && intro.body).toContain("A **program** is a list");

    const project = content.projects[0]!;
    expect(project.initialFiles).toEqual({ "main.js": "const stars = [];\n" });
    expect(project.steps.at(-1)!.filesAfter).toEqual(project.solutionFiles);
    expect(project.steps[1]!.filesAfter).toEqual(project.initialFiles);
  });

  it("reports schema problems with the file and path instead of throwing", () => {
    const entries: RegistryEntry[] = [
      {
        kind: "track",
        file: "tracks/sample-track/track.ts",
        module: { default: { slug: "other-track", title: "", order: 0 } },
      },
    ];
    const { issues } = buildContent(entries, FIXTURE_ROOT);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.file === "tracks/sample-track/track.ts")).toBe(true);
    expect(issues.map((i) => i.at)).toContain("title");
  });

  it("flags a slug that does not match its folder", async () => {
    const entries = await loadFixture();
    const track = entries.find((e) => e.kind === "track")!;
    const moved = { ...track, file: "tracks/renamed/track.ts" };
    const { issues } = buildContent([moved], FIXTURE_ROOT);
    expect(issues.some((i) => i.message.includes('must match its folder name "renamed"'))).toBe(
      true,
    );
  });

  it("reports missing referenced files", () => {
    const entries: RegistryEntry[] = [
      {
        kind: "cheatsheet",
        file: "cheatsheets/missing.ts",
        module: {
          default: {
            slug: "missing",
            track: "sample-track",
            title: "Missing",
            body: mdx("nope.mdx"),
          },
        },
      },
    ];
    const { issues } = buildContent(entries, FIXTURE_ROOT);
    expect(issues.some((i) => i.message.includes('"nope.mdx" does not exist'))).toBe(true);
  });

  it("finds broken cross references", async () => {
    const { content, sources } = buildContent(await loadFixture(), FIXTURE_ROOT);
    content.projects[0]!.prerequisites.push("sample-track/missing-lesson");
    content.lessons[0]!.glossary.push("no-such-term");
    const messages = checkReferences(content, sources).map((i) => i.message);
    expect(messages).toContain('lesson "sample-track/missing-lesson" not found');
    expect(messages).toContain('glossary term "no-such-term" not found');
  });

  it("applies SPEC section 6 standards to the items that exist", async () => {
    const { content, sources } = buildContent(await loadFixture(), FIXTURE_ROOT);
    const messages = checkStandards(content, sources).map((i) => i.message);
    expect(messages.some((m) => m.includes("quiz questions"))).toBe(true);
    expect(checkStandards({ ...content, tracks: [], lessons: [], projects: [] }, sources)).toEqual(
      [],
    );
  });

  it("writes a deterministic registry", () => {
    const { entries } = discoverContent(FIXTURE_ROOT);
    const source = registrySource(entries);
    expect(source).toContain('import * as m0 from "../../content/');
    expect(registrySource([])).toContain("export const registry: readonly RegistryEntry[] = [];");
  });

  it("encodes file references as typed placeholders", () => {
    expect(typeof mdx("a.mdx")).toBe("string");
    expect(typeof text("a.js")).toBe("string");
    expect(Object.keys(files("dir"))).toHaveLength(1);
    expect(() => mdx("a.txt")).toThrow();
  });

  it("counts prose words without code", () => {
    expect(countWords("Hello **there** friend.\n\n```js\nconst a = 1;\n```\n")).toBe(3);
  });
});
