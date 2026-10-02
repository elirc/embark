// @vitest-environment node
/**
 * Deliberately broken content (tests/fixtures/content-broken) must be rejected with a clear
 * reason that names the file, the item and the failing check.
 */
import { describe, expect, it } from "vitest";
import { emptyContent, type ContentIssue } from "@/lib/content/core";
import {
  HostUnavailableError,
  createLimiter,
  diffFiles,
  runExecutionChecks,
  type ExecutionHost,
} from "@/lib/content/execution";
import { createSandboxHost } from "@/lib/content/host";
import { checkStandards } from "@/lib/content/standards";
import { loadTree } from "../fixtures/content-tree";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const ROOT = "tests/fixtures/content-broken";
const host = () => createSandboxHost((mode) => createVmSandbox(mode), { concurrency: 3 });

/** Like `validate:content --root <tree> --skip-standards` (standards only where they are the point). */
async function validate(name: string, standards = false): Promise<ContentIssue[]> {
  const { content, sources, staticIssues } = await loadTree(`${ROOT}/${name}`, { standards });
  const exec = await runExecutionChecks(content, sources, host());
  return [...staticIssues.filter((i) => i.severity === "error"), ...exec];
}

const describeIssues = (issues: ContentIssue[]) =>
  issues.map((i) => `${i.file} @ ${i.at ?? "-"}: ${i.message}`);

describe("broken content is rejected with a clear reason", () => {
  it("a solution that fails its own check", async () => {
    expect(describeIssues(await validate("solution-fails"))).toEqual([
      'tracks/broken/lessons/greetings/lesson.ts @ sections.0.exercise.solution: exercise "say-hello": the solution fails check 1 (output): The console should show the greeting exactly. Found: "Hello, ada" (the letters match but some capitals differ).',
    ]);
  });

  it("a wrong example that passes", async () => {
    expect(describeIssues(await validate("wrong-example-passes"))).toEqual([
      'tracks/broken/lessons/totals/lesson.ts @ sections.0.exercise.wrongExample: exercise "add-up": the wrongExample passes every check; it must fail with a helpful message',
    ]);
  });

  it("a step whose filesAfter fails its task, and a last step that differs from the solution", async () => {
    expect(describeIssues(await validate("files-after-mismatch"))).toEqual([
      'tracks/broken/projects/two-lines/project.ts @ steps.1.tasks.0: step "first-line" task "move-fifty": the step\'s filesAfter fails check 1 (helperCalls): The pen should move 50 steps. Found: 1 call: move(40).',
      "tracks/broken/projects/two-lines/project.ts @ steps.3.filesAfter: the last step's files differ from solutionFiles (main.js differs at line 2)",
    ]);
  });

  it("a challenge solution that fails a hidden test", async () => {
    expect(describeIssues(await validate("challenge-hidden-fails"))).toEqual([
      'tracks/broken/challenges/absolute.ts @ solution: challenge "absolute": the solution fails hidden test "negatives": absolute(-3) returned -3.',
    ]);
  });

  it("a predict answer that does not match the real output", async () => {
    expect(describeIssues(await validate("predict-wrong"))).toEqual([
      'tracks/broken/lessons/sums/lesson.ts @ sections.0.exercise.answer: exercise "guess-the-sum": the answer "6" does not match the real output: the code printed "24".',
    ]);
  });

  it("a runnable example that throws", async () => {
    expect(describeIssues(await validate("example-throws"))).toEqual([
      'glossary/variable.ts @ example: example of term "variable": the program stopped on line 2 of main.js with ReferenceError: greting is not defined',
    ]);
  });

  it("a dangling glossary reference", async () => {
    const issues = describeIssues(await validate("dangling-glossary"));
    expect(issues).toContain(
      'tracks/broken/lessons/names/lesson.ts @ glossary.0: glossary term "identifier" not found',
    );
    expect(issues).toContain(
      'tracks/broken/lessons/names/lesson.ts @ sections.0.body: internal link "/reference/identifier" does not resolve',
    );
  });

  it("a lesson below the standards", async () => {
    const messages = (await validate("below-standards", true)).map((i) => i.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        "has 1 sections; lessons have 5 to 8",
        "has 2 words of prose; lessons have 600 to 1000",
        "has 1 coding exercises; needs at least 3",
        "needs a predict-the-output exercise",
        "needs a fix-the-bug exercise",
        "has 0 quiz questions; lessons have exactly 5",
      ]),
    );
  });

  it("an exercise without a plausible wrong answer", async () => {
    const { content, sources } = await loadTree(`${ROOT}/below-standards`, { standards: false });
    const section = content.lessons[0]!.sections[0]!;
    if (section.kind === "exercise" && section.exercise.type === "code") {
      delete section.exercise.wrongExample;
    }
    expect(checkStandards(content, sources).map((i) => i.message)).toContain(
      'exercise "print-one" needs a wrongExample: a plausible mistake that must fail',
    );
  });
});

describe("execution pass plumbing", () => {
  it("does nothing without a host or without content", async () => {
    const { content, sources } = await loadTree(`${ROOT}/solution-fails`);
    expect(await runExecutionChecks(content, sources, null)).toEqual([]);
    const never: ExecutionHost = {
      run: () => Promise.reject(new Error("should not run")),
      check: () => Promise.reject(new Error("should not run")),
      exercise: () => Promise.reject(new Error("should not run")),
      challenge: () => Promise.reject(new Error("should not run")),
      close: async () => {},
    };
    expect(await runExecutionChecks(emptyContent(), new Map(), never)).toEqual([]);
  });

  it("reports an unavailable host once, and other host failures per item", async () => {
    const { content, sources } = await loadTree(`${ROOT}/solution-fails`);
    const down: ExecutionHost = {
      ...host(),
      exercise: () => Promise.reject(new HostUnavailableError("no browser")),
    };
    expect(await runExecutionChecks(content, sources, down)).toEqual([
      {
        file: "(execution)",
        message: "the execution pass could not run: no browser. Use --no-exec to skip it.",
        severity: "error",
      },
    ]);
    const flaky: ExecutionHost = {
      ...host(),
      exercise: () => Promise.reject(new Error("timed out after 60s")),
    };
    const issues = await runExecutionChecks(content, sources, flaky);
    expect(issues[0]!.message).toBe('exercise "say-hello": could not run (timed out after 60s)');
  });

  it("limits concurrency and diffs file sets", async () => {
    const limit = createLimiter(2);
    let active = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 6 }, () =>
        limit(async () => {
          active += 1;
          peak = Math.max(peak, active);
          await new Promise((r) => setTimeout(r, 5));
          active -= 1;
        }),
      ),
    );
    expect(peak).toBe(2);
    expect(diffFiles({ "a.js": "x", "c.js": "" }, { "a.js": "x\ny", "b.js": "" })).toBe(
      "a.js differs at line 2; b.js is missing; c.js is extra",
    );
    expect(diffFiles({ "a.js": "x" }, { "a.js": "x" })).toBe("no difference");
  });
});
