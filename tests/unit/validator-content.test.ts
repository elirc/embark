// @vitest-environment node
/**
 * The real content (content/) through every validator pass. Schemas, references and standards
 * (with the full curriculum totals, as `validate:content --strict-totals`) cover the whole
 * tree. The execution pass here runs on the Node test sandbox, which supports console and
 * canvas programs without timers or the DOM, so it covers track 1, the house template; the
 * browser pass over every track is `npm run validate:content` (and tests/e2e/check-*.spec.ts).
 */
import { describe, expect, it } from "vitest";
import { createSandboxHost } from "@/lib/content/host";
import { runExecutionChecks } from "@/lib/content/execution";
import { restrictContent } from "@/lib/content/scope";
import { checkStandards, lessonWords } from "@/lib/content/standards";
import { loadTree } from "../fixtures/content-tree";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

describe("content", () => {
  it("passes schemas, references and standards with the full curriculum totals", async () => {
    const { content, sources, staticIssues } = await loadTree("content", { standards: false });
    const issues = [...staticIssues, ...checkStandards(content, sources, { strictTotals: true })];
    expect(issues).toEqual([]);
    expect(content.tracks).toHaveLength(11);
    expect(content.tracks.some((t) => t.draft)).toBe(false);
    const lesson = content.lessons.find((l) => l.slug === "printing")!;
    const words = lessonWords(lesson);
    expect(words).toBeGreaterThanOrEqual(600);
    expect(words).toBeLessThanOrEqual(1000);
    const project = content.projects.find((p) => p.slug === "constellation-map")!;
    expect(project.steps.length).toBeGreaterThanOrEqual(12);
    expect(project.steps.reduce((n, s) => n + s.tasks.length, 0)).toBeGreaterThanOrEqual(6);
  }, 60_000);

  it("passes the execution pass for track 1: solutions pass, wrong answers fail, examples run", async () => {
    const { content, sources } = await loadTree("content", { standards: false });
    const only = (file: string) => file.startsWith("tracks/first-steps/");
    const scoped = restrictContent(content, sources, only);
    expect(scoped.lessons).toHaveLength(8);
    expect(scoped.projects).toHaveLength(3);
    expect(scoped.challenges).toHaveLength(30);
    const host = createSandboxHost((mode) => createVmSandbox(mode), { concurrency: 4 });
    const issues = await runExecutionChecks(content, sources, host, { only });
    expect(issues).toEqual([]);
  }, 120_000);
});
