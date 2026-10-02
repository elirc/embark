// @vitest-environment node
/**
 * The real sample content (content/) through every validator pass, with the execution pass
 * run by the checker on the Node test sandbox (the browser pass is covered by
 * `npm run validate:content` and tests/e2e/check-*.spec.ts).
 */
import { describe, expect, it } from "vitest";
import { createSandboxHost } from "@/lib/content/host";
import { runExecutionChecks } from "@/lib/content/execution";
import { lessonWords } from "@/lib/content/standards";
import { loadTree } from "../fixtures/content-tree";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

describe("sample content", () => {
  it("passes schemas, references and standards (track counts are draft warnings)", async () => {
    const { content, staticIssues } = await loadTree("content");
    expect(staticIssues.filter((i) => i.severity === "error")).toEqual([]);
    expect(staticIssues.every((i) => i.file === "tracks/first-steps/track.ts")).toBe(true);
    const lesson = content.lessons.find((l) => l.slug === "printing")!;
    const words = lessonWords(lesson);
    expect(words).toBeGreaterThanOrEqual(600);
    expect(words).toBeLessThanOrEqual(1000);
    const project = content.projects.find((p) => p.slug === "constellation-map")!;
    expect(project.steps.length).toBeGreaterThanOrEqual(12);
    expect(project.steps.reduce((n, s) => n + s.tasks.length, 0)).toBeGreaterThanOrEqual(6);
  });

  it("passes the execution pass: solutions pass, wrong answers fail, examples run", async () => {
    const { content, sources } = await loadTree("content");
    const host = createSandboxHost((mode) => createVmSandbox(mode), { concurrency: 4 });
    const issues = await runExecutionChecks(content, sources, host);
    expect(issues).toEqual([]);
  }, 60_000);
});
