// @vitest-environment node
/**
 * Content tooling pass 3: in development one broken content file (a missing step `.mdx`, a
 * schema error) is skipped instead of taking every page down.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { buildContent, withoutBrokenFiles, type RegistryEntry } from "@/lib/content/core";
import { mdx } from "@/lib/content/define";
import { discoverContent } from "@/lib/content/discover";

const FIXTURE_ROOT = path.join(process.cwd(), "tests/fixtures/content");

async function loadFixture(): Promise<RegistryEntry[]> {
  const { entries } = discoverContent(FIXTURE_ROOT);
  return Promise.all(
    entries.map(async (e) => ({
      ...e,
      module: await import(/* @vite-ignore */ pathToFileURL(path.join(FIXTURE_ROOT, e.file)).href),
    })),
  );
}

describe("withoutBrokenFiles", () => {
  it("drops only the items whose file has an error", async () => {
    const entries = await loadFixture();
    // The lesson now points at a step body that does not exist, and the term has the wrong slug.
    const broken = entries.map((e) => {
      const mod = e.module as { default: Record<string, unknown> };
      if (e.kind === "term") return { ...e, module: { default: { ...mod.default, slug: "nope" } } };
      return e;
    });
    const { content, issues, sources } = buildContent(broken, FIXTURE_ROOT);
    const errors = issues.filter((i) => i.severity === "error");
    expect(errors.map((e) => e.file)).toEqual(["glossary/variable.ts"]);
    expect(content.glossary).toHaveLength(1);

    const kept = withoutBrokenFiles(content, sources, new Set(errors.map((e) => e.file)));
    expect(kept.glossary).toEqual([]);
    expect(kept.lessons).toEqual(content.lessons);
    expect(kept.projects).toEqual(content.projects);
    expect(kept.tracks).toEqual(content.tracks);
    expect(kept.challenges).toEqual(content.challenges);
    expect(kept.cheatsheets).toEqual(content.cheatsheets);
  });

  it("an item that fails its schema (a missing .mdx) is already left out; the rest stays", async () => {
    const entries = await loadFixture();
    const lessonFile = entries.find((e) => e.kind === "lesson")!.file;
    const broken = entries.map((e) => {
      if (e.kind !== "lesson") return e;
      const lesson = (e.module as { default: { sections: Record<string, unknown>[] } }).default;
      return {
        ...e,
        module: {
          default: {
            ...lesson,
            sections: [{ ...lesson.sections[0], body: mdx("sections/missing.mdx") }],
          },
        },
      };
    });
    const { content, issues, sources } = buildContent(broken, FIXTURE_ROOT);
    const errors = issues.filter((i) => i.severity === "error");
    expect(errors.length).toBeGreaterThan(0);
    expect(new Set(errors.map((e) => e.file))).toEqual(new Set([lessonFile]));
    const kept = withoutBrokenFiles(content, sources, new Set(errors.map((e) => e.file)));
    expect(kept.lessons).toEqual([]);
    expect(kept.projects).toHaveLength(1);
    expect(kept.glossary).toHaveLength(1);
  });
});
