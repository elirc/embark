// @vitest-environment node
/**
 * `validate:content --only <prefix,...>` (lib/content/scope.ts): the whole tree loads, but only
 * in-scope items report issues and run, and missing targets outside the scope are warnings.
 */
import { describe, expect, it } from "vitest";
import type { ContentIssue } from "@/lib/content/core";
import { runExecutionChecks, type ExecutionHost } from "@/lib/content/execution";
import { createSandboxHost } from "@/lib/content/host";
import { checkReferences } from "@/lib/content/references";
import {
  OUTSIDE_SCOPE_LABEL,
  createScope,
  missingTargetPaths,
  normalizePrefix,
  parseScope,
  restrictContent,
  scopeIssues,
  unmatchedPrefixes,
} from "@/lib/content/scope";
import { checkInlineMarkdown } from "@/lib/content/standards";
import { loadTree } from "../fixtures/content-tree";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const BROKEN = "tests/fixtures/content-broken";
const SAMPLE = "tests/fixtures/content";
const describeIssues = (issues: ContentIssue[]) =>
  issues.map((i) => `${i.severity} ${i.file} @ ${i.at ?? "-"}: ${i.message}`);

/** A host that records which operations ran, on the Node test sandbox. */
function recordingHost() {
  const inner = createSandboxHost((mode) => createVmSandbox(mode), { concurrency: 3 });
  const calls: string[] = [];
  const host: ExecutionHost = {
    concurrency: inner.concurrency,
    run: (request) => {
      calls.push(`run:${Object.values(request.files).join("").slice(0, 30)}`);
      return inner.run(request);
    },
    check: (request, checks) => {
      calls.push("check");
      return inner.check(request, checks);
    },
    exercise: (exercise, submission) => {
      calls.push(`exercise:${exercise.id}`);
      return inner.exercise(exercise, submission);
    },
    challenge: (challenge, code) => {
      calls.push(`challenge:${challenge.id}`);
      return inner.challenge(challenge, code);
    },
    close: () => inner.close(),
  };
  return { host, calls };
}

describe("parsing --only", () => {
  it("normalises prefixes relative to content/", () => {
    expect(normalizePrefix("content/glossary")).toBe("glossary");
    expect(normalizePrefix(".\\tracks\\the-dom\\lessons")).toBe("tracks/the-dom/lessons");
    expect(normalizePrefix(" ./tracks/first-steps/ ")).toBe("tracks/first-steps/");
    expect(normalizePrefix("content")).toBe("");
    expect(parseScope("tracks/the-dom/lessons, glossary,").prefixes).toEqual([
      "tracks/the-dom/lessons",
      "glossary",
    ]);
  });

  it("rejects an empty list", () => {
    expect(() => parseScope(undefined)).toThrow(/--only needs/);
    expect(() => parseScope(" , ")).toThrow(/--only needs/);
  });

  it("matches by plain prefix and reports prefixes that match nothing", () => {
    const scope = createScope(["tracks/the-dom/lessons", "glossary"]);
    expect(scope.includes("tracks/the-dom/lessons/events/lesson.ts")).toBe(true);
    expect(scope.includes("glossary/variable.ts")).toBe(true);
    expect(scope.includes("tracks/the-dom/track.ts")).toBe(false);
    expect(scope.includes("cheatsheets/the-dom.ts")).toBe(false);
    expect(
      unmatchedPrefixes(createScope(["glossary", "tracks/the-dmo"]), ["glossary/a.ts"]),
    ).toEqual(["tracks/the-dmo"]);
  });
});

describe("where a missing target would live", () => {
  const issue = (file: string, message: string): ContentIssue => ({
    file,
    message,
    severity: "error",
  });
  it("maps each not-found message to candidate content paths", () => {
    const tracks = ["a", "b"];
    expect(
      missingTargetPaths(
        issue("tracks/a/track.ts", 'lesson "x" not found in tracks/a/lessons/'),
        tracks,
      ),
    ).toEqual(["tracks/a/lessons/x/lesson.ts"]);
    expect(missingTargetPaths(issue("glossary/t.ts", 'lesson "b/y" not found'), tracks)).toEqual([
      "tracks/b/lessons/y/lesson.ts",
    ]);
    expect(missingTargetPaths(issue("tracks/b/track.ts", 'project "p" not found'), tracks)).toEqual(
      ["tracks/b/projects/p/project.ts"],
    );
    expect(missingTargetPaths(issue("cheatsheets/s.ts", 'track "z" not found'), tracks)).toEqual([
      "tracks/z/track.ts",
    ]);
    expect(missingTargetPaths(issue("x", 'glossary term "closure" not found'), tracks)).toEqual([
      "glossary/closure.ts",
    ]);
    const link = (href: string) =>
      missingTargetPaths(issue("x", `internal link "${href}" does not resolve`), tracks);
    expect(link("/reference/closure")).toEqual(["glossary/closure.ts", "cheatsheets/closure.ts"]);
    expect(link("/lessons/a/x")).toEqual(["tracks/a/lessons/x/lesson.ts"]);
    expect(link("/projects/p/build")).toEqual([
      "tracks/a/projects/p/project.ts",
      "tracks/b/projects/p/project.ts",
    ]);
    expect(link("/challenges/c")).toEqual(["tracks/a/challenges/c.ts", "tracks/b/challenges/c.ts"]);
    expect(link("/tracks/q")).toEqual(["tracks/q/track.ts"]);
    expect(link("/nowhere")).toBeNull();
    expect(missingTargetPaths(issue("x", "lesson is not listed in track.ts"), tracks)).toBeNull();
  });
});

describe("scoping issues on fixture trees", () => {
  it("downgrades a missing glossary term outside the scope, keeps it an error inside", async () => {
    const { content, staticIssues } = await loadTree(`${BROKEN}/dangling-glossary`, {
      standards: false,
    });
    const errors = staticIssues.filter((i) => i.severity === "error");
    expect(errors).toHaveLength(2);

    const lessonsOnly = scopeIssues(errors, createScope(["tracks/broken/lessons"]), content);
    expect(describeIssues(lessonsOnly.issues)).toEqual([
      `warning tracks/broken/lessons/names/lesson.ts @ glossary.0: glossary term "identifier" not found ${OUTSIDE_SCOPE_LABEL}`,
      `warning tracks/broken/lessons/names/lesson.ts @ sections.0.body: internal link "/reference/identifier" does not resolve ${OUTSIDE_SCOPE_LABEL}`,
    ]);
    expect(lessonsOnly.hidden).toBe(0);

    const withGlossary = scopeIssues(
      errors,
      createScope(["tracks/broken/lessons", "glossary"]),
      content,
    );
    expect(withGlossary.issues).toEqual(errors);

    const glossaryOnly = scopeIssues(errors, createScope(["glossary"]), content);
    expect(glossaryOnly).toEqual({ issues: [], hidden: 2 });
  });

  it("downgrades hint links to terms outside the scope", async () => {
    const { content, sources } = await loadTree(`${BROKEN}/hint-link-dangling`, {
      standards: false,
    });
    const inline = checkInlineMarkdown(content, sources);
    const scoped = scopeIssues(inline, createScope(["tracks/broken"]), content);
    expect(scoped.issues.map((i) => [i.severity, i.message])).toEqual([
      [
        "warning",
        `internal link "/reference/string-literal" does not resolve ${OUTSIDE_SCOPE_LABEL}`,
      ],
    ]);
  });

  it("keeps a track's missing lesson an error when the track folder is in scope", async () => {
    const { content, sources } = await loadTree(SAMPLE, { standards: false });
    content.tracks[0]!.lessons.push("ghost");
    const issues = checkReferences(content, sources);
    const ghost = 'lesson "ghost" not found in tracks/sample-track/lessons/';
    expect(issues.map((i) => i.message)).toEqual([ghost]);

    const track = scopeIssues(issues, createScope(["tracks/sample-track"]), content);
    expect(track.issues.map((i) => [i.severity, i.message])).toEqual([["error", ghost]]);
    const trackFile = scopeIssues(issues, createScope(["tracks/sample-track/track.ts"]), content);
    expect(trackFile.issues.map((i) => [i.severity, i.message])).toEqual([
      ["warning", `${ghost} ${OUTSIDE_SCOPE_LABEL}`],
    ]);
  });

  it("always keeps issues that belong to no content file; never downgrades other errors", async () => {
    const { content } = await loadTree(SAMPLE, { standards: false });
    const issues: ContentIssue[] = [
      { file: "(execution)", message: "the execution pass could not run", severity: "error" },
      { file: "../lib/content/registry.generated.ts", message: "stale", severity: "error" },
      {
        file: "tracks/sample-track/lessons/greetings/lesson.ts",
        message: "has 2 sections; lessons have 5 to 8",
        severity: "error",
      },
      { file: "glossary/variable.ts", message: "outside", severity: "warning" },
    ];
    const scoped = scopeIssues(issues, createScope(["tracks/sample-track/lessons"]), content);
    expect(scoped.issues).toEqual(issues.slice(0, 3));
    expect(scoped.hidden).toBe(1);
  });
});

describe("the execution pass runs only in-scope items", () => {
  it("restricts runnable content to in-scope files", async () => {
    const { content, sources } = await loadTree(SAMPLE, { standards: false });
    const only = restrictContent(content, sources, createScope(["glossary"]).includes);
    expect(only.lessons).toEqual([]);
    expect(only.projects).toEqual([]);
    expect(only.challenges).toEqual([]);
    expect(only.glossary.map((t) => t.slug)).toEqual(["variable"]);
    expect(only.tracks).toBe(content.tracks);
  });

  it("runs nothing else when --only names the challenges folder", async () => {
    const { content, sources } = await loadTree(SAMPLE, { standards: false });
    const { host, calls } = recordingHost();
    const scope = createScope(["tracks/sample-track/challenges"]);
    const issues = await runExecutionChecks(content, sources, host, { only: scope.includes });
    expect(issues).toEqual([]);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => c.startsWith("challenge:"))).toBe(true);
  });

  it("still reports a failing in-scope solution, and skips it when out of scope", async () => {
    const { content, sources } = await loadTree(`${BROKEN}/solution-fails`, { standards: false });
    const inScope = await runExecutionChecks(content, sources, recordingHost().host, {
      only: createScope(["tracks/broken/lessons"]).includes,
    });
    expect(inScope.map((i) => i.at)).toEqual(["sections.0.exercise.solution"]);
    const { host, calls } = recordingHost();
    const outside = await runExecutionChecks(content, sources, host, {
      only: createScope(["glossary"]).includes,
    });
    expect(outside).toEqual([]);
    expect(calls).toEqual([]);
  });
});
