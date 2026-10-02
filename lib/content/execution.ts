/**
 * Execution checks for `npm run validate:content` (SPEC section 7, "Content validator").
 *
 * Every hook runs content in the real sandbox through an `ExecutionHost` (the Playwright host
 * in `playwright-host.ts` drives headless Chromium on the `/dev/check` harness page, so
 * validation uses exactly what learners use) and returns one `ContentIssue` per problem. Each
 * issue names the file, the item (exercise, step and task, challenge test, example), the check
 * index and the failing message.
 *
 * What is verified (SPEC 7):
 * - code / fix / blanks: the solution passes every check; `wrongExample` fails; a fix
 *   exercise's buggy starter fails; blanks filled with each answer and accepted spelling pass.
 * - predict: `answer` equals the real output; `wrongAnswer` and other options do not.
 * - order: every accepted arrangement passes (and its checks); `wrongOrder` fails.
 * - projects: each practice step's `filesAfter` (overlaid on the step's starting files) passes
 *   that step's tasks and the starting files do not; the last step equals `solutionFiles`.
 * - challenges: `solution` and `alternative.code` pass every visible and hidden test; the
 *   starter does not.
 * - every runnable example (explain sections, concept steps, choice exercises, glossary) runs
 *   without errors or timeouts.
 *
 * Items run concurrently up to `host.concurrency`. If the host cannot start at all (no
 * browser, no dev server, runner missing) the pass reports one clear issue instead of one per
 * item.
 */
import { describeError } from "@/lib/checker/feedback";
import type { ChallengeResult } from "@/lib/checker/challenge";
import type { ExerciseSubmission } from "@/lib/checker/exercise";
import { fillBlanks } from "@/lib/checker/exercise";
import { exampleRequest, projectRequest } from "@/lib/checker/request";
import type { CheckResult, TaskResult } from "@/lib/checker/types";
import type { RunRequest, RunResult } from "@/lib/runner/types";
import { sourceKey, type Content, type ContentIssue, type SourceMap } from "./core";
import { restrictContent } from "./scope";
import type {
  Challenge,
  Check,
  ContentKind,
  Exercise,
  ExerciseOf,
  Files,
  Lesson,
  Project,
  RunMode,
} from "./schemas";

/** What the hooks need from the sandbox host. */
export interface ExecutionHost {
  /** Run files in a fresh sandbox and return the result. */
  run(request: RunRequest): Promise<RunResult>;
  /** Run files, then evaluate checks against that fresh run. */
  check(request: RunRequest, checks: Check[]): Promise<TaskResult>;
  /** Apply an exercise's passing rule to a submission (lib/checker `runExercise`). */
  exercise(exercise: Exercise, submission: ExerciseSubmission): Promise<TaskResult>;
  /** Run a challenge's visible and hidden tests against code (lib/checker `runChallenge`). */
  challenge(challenge: Challenge, code: string): Promise<ChallengeResult>;
  /** Release the browser (and any server the host started). */
  close(): Promise<void>;
  /** How many operations may run at once. Default 1. */
  readonly concurrency?: number;
}

/** Thrown by a host that cannot run anything at all; the pass stops with one issue. */
export class HostUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HostUnavailableError";
  }
}

export interface ExecutionContext {
  content: Content;
  sources: SourceMap;
  host: ExecutionHost;
  /** Run `fn` when a host slot is free (bounded by `host.concurrency`). */
  limit<T>(fn: () => Promise<T>): Promise<T>;
}

/** A semaphore: at most `n` promises from `limit` run at once. */
export function createLimiter(n: number): <T>(fn: () => Promise<T>) => Promise<T> {
  let active = 0;
  const queue: (() => void)[] = [];
  const release = () => {
    active -= 1;
    queue.shift()?.();
  };
  return async <T>(fn: () => Promise<T>) => {
    if (active >= Math.max(1, n)) await new Promise<void>((resolve) => queue.push(resolve));
    active += 1;
    try {
      return await fn();
    } finally {
      release();
    }
  };
}

const fileOf = (ctx: Pick<ExecutionContext, "sources">, kind: ContentKind, id: string) =>
  ctx.sources.get(sourceKey(kind, id)) ?? `${kind}:${id}`;

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** One line describing a failing check: "check 2 (output): <message>". */
export function describeFailure(check: CheckResult | undefined, checks?: readonly Check[]): string {
  if (!check) return "no checks ran";
  const type = checks?.[check.checkIndex]?.type;
  return `check ${check.checkIndex + 1}${type ? ` (${type})` : ""}: ${check.message}`;
}

const crashed = (r: TaskResult) =>
  r.results.find((x) => !x.pass && /the checker could not finish/.test(x.message));

type Report = (at: string | undefined, message: string) => void;

/** Run one host operation for an item, turning unexpected failures into issues. */
async function attempt<T>(
  ctx: ExecutionContext,
  report: Report,
  at: string | undefined,
  label: string,
  fn: () => Promise<T>,
): Promise<T | undefined> {
  try {
    return await ctx.limit(fn);
  } catch (error) {
    if (error instanceof HostUnavailableError) throw error;
    report(at, `${label}: could not run (${errorText(error)})`);
    return undefined;
  }
}

/** Verify a runnable exercise's solution and wrong example (code, fix, blanks; predict checks). */
async function verifyRunnable(
  ex: ExerciseOf<"code" | "fix" | "blanks">,
  at: string,
  ctx: ExecutionContext,
  report: Report,
): Promise<void> {
  const label = `exercise "${ex.id}"`;
  const solution = await attempt(ctx, report, `${at}.solution`, label, () =>
    ctx.host.exercise(ex, { kind: "files", files: ex.solution }),
  );
  if (solution && !solution.pass) {
    report(
      `${at}.solution`,
      `${label}: the solution fails ${describeFailure(solution.firstFailure, ex.checks)}`,
    );
  }

  if (ex.wrongExample) {
    const wrong = await attempt(ctx, report, `${at}.wrongExample`, label, () =>
      ctx.host.exercise(ex, { kind: "files", files: ex.wrongExample! }),
    );
    if (wrong?.pass) {
      report(
        `${at}.wrongExample`,
        `${label}: the wrongExample passes every check; it must fail with a helpful message`,
      );
    } else if (wrong && crashed(wrong)) {
      report(
        `${at}.wrongExample`,
        `${label}: the wrongExample only fails because a checker crashed (${describeFailure(crashed(wrong), ex.checks)})`,
      );
    }
  }

  if (ex.type === "fix") {
    const buggy = await attempt(ctx, report, `${at}.starter`, label, () =>
      ctx.host.exercise(ex, { kind: "files", files: ex.starter }),
    );
    if (buggy?.pass) {
      report(
        `${at}.starter`,
        `${label}: the buggy starter already passes every check, so the checks do not catch the bug`,
      );
    }
  }

  if (ex.type === "blanks") {
    const answers = Object.fromEntries(ex.blanks.map((b) => [b.id, b.answer]));
    const filled = fillBlanks(ex.starter, answers);
    if (!sameFiles(filled, ex.solution)) {
      report(
        `${at}.solution`,
        `${label}: the solution must equal the starter with every blank's answer filled in (${diffFiles(filled, ex.solution)})`,
      );
    }
    const result = await attempt(ctx, report, `${at}.blanks`, label, () =>
      ctx.host.exercise(ex, { kind: "blanks", values: answers }),
    );
    if (result && !result.pass) {
      report(
        `${at}.blanks`,
        `${label}: the starter filled with the answers fails ${describeFailure(result.firstFailure, ex.checks)}`,
      );
    }
    for (const [bi, blank] of ex.blanks.entries()) {
      for (const alt of blank.accept ?? []) {
        const r = await attempt(ctx, report, `${at}.blanks.${bi}`, label, () =>
          ctx.host.exercise(ex, { kind: "blanks", values: { ...answers, [blank.id]: alt } }),
        );
        if (r && !r.pass) {
          report(
            `${at}.blanks.${bi}.accept`,
            `${label}: the accepted spelling "${alt}" for blank "${blank.id}" fails ${describeFailure(r.firstFailure, ex.checks)}`,
          );
        }
      }
    }
  }
}

function lessonReporter(lesson: Lesson, ctx: ExecutionContext, issues: ContentIssue[]): Report {
  const file = fileOf(ctx, "lesson", `${lesson.track}/${lesson.slug}`);
  return (at, message) => issues.push({ file, at, message, severity: "error" });
}

const exerciseSections = (lesson: Lesson) =>
  lesson.sections.flatMap((s, i) =>
    s.kind === "exercise" ? [{ exercise: s.exercise, at: `sections.${i}.exercise` }] : [],
  );

/** Each exercise `solution` passes its checks; each `wrongExample` fails with a message. */
export async function verifyExerciseSolutions(
  lesson: Lesson,
  ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const report = lessonReporter(lesson, ctx, issues);
  await Promise.all(
    exerciseSections(lesson).map(async ({ exercise: ex, at }) => {
      switch (ex.type) {
        case "code":
        case "fix":
        case "blanks":
          return verifyRunnable(ex, at, ctx, report);
        case "order":
          return verifyOrder(ex, at, ctx, report);
        case "choice":
        case "predict":
          return; // choice: pure; predict: verifyPredictions
      }
    }),
  );
  return sortIssues(issues);
}

async function verifyOrder(
  ex: ExerciseOf<"order">,
  at: string,
  ctx: ExecutionContext,
  report: Report,
): Promise<void> {
  const label = `exercise "${ex.id}"`;
  const indentsOf = (order: number[]) =>
    order.map((i) => (ex.lines[i] ?? "").length - (ex.lines[i] ?? "").trimStart().length);
  for (const [ai, order] of ex.accepted.entries()) {
    const r = await attempt(ctx, report, `${at}.accepted.${ai}`, label, () =>
      ctx.host.exercise(ex, { kind: "order", order, indents: indentsOf(order) }),
    );
    if (r && !r.pass) {
      report(
        `${at}.accepted.${ai}`,
        `${label}: accepted arrangement ${ai + 1} fails ${describeFailure(r.firstFailure, ex.checks)}`,
      );
    }
  }
  if (ex.wrongOrder) {
    const order = ex.wrongOrder;
    const r = await attempt(ctx, report, `${at}.wrongOrder`, label, () =>
      ctx.host.exercise(ex, { kind: "order", order, indents: indentsOf(order) }),
    );
    if (r?.pass) report(`${at}.wrongOrder`, `${label}: the wrongOrder is accepted; it must fail`);
  }
}

/** Predict exercises' `answer` equals the real output of `starter`; wrong answers do not. */
export async function verifyPredictions(
  lesson: Lesson,
  ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const report = lessonReporter(lesson, ctx, issues);
  const predicts = exerciseSections(lesson).filter(
    (x): x is { exercise: ExerciseOf<"predict">; at: string } => x.exercise.type === "predict",
  );
  await Promise.all(
    predicts.map(async ({ exercise: ex, at }) => {
      const label = `exercise "${ex.id}"`;
      const answer = await attempt(ctx, report, `${at}.answer`, label, () =>
        ctx.host.exercise(ex, { kind: "predict", answer: ex.answer }),
      );
      if (answer && !answer.pass) {
        report(
          `${at}.answer`,
          `${label}: the answer ${JSON.stringify(ex.answer)} does not match the real output: ${(answer.firstFailure?.message ?? "").replace(/^[\s\S]*?Found: /, "")}`,
        );
      }
      const wrongs = [
        ...(ex.wrongAnswer !== undefined ? [{ text: ex.wrongAnswer, where: "wrongAnswer" }] : []),
        ...(ex.options ?? [])
          .map((text, i) => ({ text, where: `options.${i}` }))
          .filter((o) => o.text !== ex.answer),
      ];
      for (const wrong of wrongs) {
        const r = await attempt(ctx, report, `${at}.${wrong.where}`, label, () =>
          ctx.host.exercise(ex, { kind: "predict", answer: wrong.text }),
        );
        if (r?.pass) {
          report(
            `${at}.${wrong.where}`,
            `${label}: ${JSON.stringify(wrong.text)} also matches the real output, so it cannot be a wrong answer`,
          );
        }
      }
      if (ex.checks.length > 0) {
        const r = await attempt(ctx, report, `${at}.checks`, label, () =>
          ctx.host.exercise({ ...ex, type: "code" } as ExerciseOf<"code">, {
            kind: "files",
            files: ex.solution,
          }),
        );
        if (r && !r.pass)
          report(
            `${at}.checks`,
            `${label}: the solution fails ${describeFailure(r.firstFailure, ex.checks)}`,
          );
      }
    }),
  );
  return sortIssues(issues);
}

export function sameFiles(a: Files, b: Files): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => a[k] === b[k]);
}

/** A short description of how two file sets differ: missing, extra or changed files. */
export function diffFiles(actual: Files, expected: Files): string {
  const parts: string[] = [];
  for (const k of Object.keys(expected).sort()) {
    if (actual[k] === undefined) parts.push(`${k} is missing`);
    else if (actual[k] !== expected[k]) {
      const a = actual[k]!.split("\n");
      const e = expected[k]!.split("\n");
      const line = e.findIndex((l, i) => a[i] !== l);
      parts.push(`${k} differs at line ${(line < 0 ? e.length : line) + 1}`);
    }
  }
  for (const k of Object.keys(actual).sort())
    if (expected[k] === undefined) parts.push(`${k} is extra`);
  return parts.join("; ") || "no difference";
}

/**
 * Each practice step's `filesAfter` passes that step's tasks (run against filesAfter overlaid
 * on the step's starting files), the starting files do not already pass them, and the last
 * step's `filesAfter` equals `solutionFiles`.
 */
export async function verifyProjectSteps(
  project: Project,
  ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const file = fileOf(ctx, "project", project.slug);
  const report: Report = (at, message) => issues.push({ file, at, message, severity: "error" });

  const last = project.steps.at(-1);
  if (last && !sameFiles(last.filesAfter, project.solutionFiles)) {
    report(
      `steps.${project.steps.length - 1}.filesAfter`,
      `the last step's files differ from solutionFiles (${diffFiles(last.filesAfter, project.solutionFiles)})`,
    );
  }

  const jobs: Promise<void>[] = [];
  project.steps.forEach((step, si) => {
    if (step.kind !== "practice") return;
    const start = si === 0 ? project.initialFiles : project.steps[si - 1]!.filesAfter;
    const after = { ...start, ...step.filesAfter };
    step.tasks.forEach((task, ti) => {
      const at = `steps.${si}.tasks.${ti}`;
      const label = `step "${step.id}" task "${task.id}"`;
      jobs.push(
        (async () => {
          const done = await attempt(ctx, report, at, label, () =>
            ctx.host.check(projectRequest(project, after), task.checks),
          );
          if (done && !done.pass) {
            report(
              at,
              `${label}: the step's filesAfter fails ${describeFailure(done.firstFailure, task.checks)}`,
            );
          }
          const before = await attempt(ctx, report, at, label, () =>
            ctx.host.check(projectRequest(project, start), task.checks),
          );
          if (before?.pass) {
            report(
              at,
              `${label}: the step's starting files already pass every check, so the task cannot tell whether the learner did it`,
            );
          }
        })(),
      );
    });
  });
  await Promise.all(jobs);
  return sortIssues(issues);
}

function caseFailures(result: ChallengeResult): string[] {
  return result.cases
    .filter((c) => !c.pass)
    .map((c) => `${c.hidden ? "hidden" : "visible"} test "${c.label}": ${c.message}`);
}

/** The challenge `solution` passes every visible and hidden test; so does `alternative.code`. */
export async function verifyChallengeSolution(
  challenge: Challenge,
  ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const file = fileOf(ctx, "challenge", challenge.id);
  const report: Report = (at, message) => issues.push({ file, at, message, severity: "error" });
  const label = `challenge "${challenge.id}"`;

  const versions: { at: string; code: string; name: string; mustPass: boolean }[] = [
    { at: "solution", code: challenge.solution, name: "the solution", mustPass: true },
    {
      at: "alternative.code",
      code: challenge.alternative.code,
      name: "the alternative",
      mustPass: true,
    },
    { at: "starter", code: challenge.starter, name: "the starter", mustPass: false },
  ];
  await Promise.all(
    versions.map(async (v) => {
      const result = await attempt(ctx, report, v.at, label, () =>
        ctx.host.challenge(challenge, v.code),
      );
      if (!result) return;
      if (v.mustPass && !result.pass) {
        for (const failure of caseFailures(result))
          report(v.at, `${label}: ${v.name} fails ${failure}`);
        if (result.cases.length === 0) report(v.at, `${label}: ${v.name} ran no tests`);
      }
      if (!v.mustPass && result.pass) {
        report(
          v.at,
          `${label}: the starter already passes every test, so the tests do not check anything`,
        );
      }
    }),
  );
  return sortIssues(issues);
}

interface ExampleJob {
  kind: ContentKind;
  id: string;
  at: string;
  label: string;
  request: RunRequest;
}

function collectExamples(content: Content): ExampleJob[] {
  const jobs: ExampleJob[] = [];
  const add = (
    kind: ContentKind,
    id: string,
    at: string,
    label: string,
    example: { files: Files; mode: RunMode; entry?: string },
  ) => jobs.push({ kind, id, at, label, request: exampleRequest(example) });

  for (const lesson of content.lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    lesson.sections.forEach((s, i) => {
      if (s.kind === "explain" && s.example) {
        add("lesson", id, `sections.${i}.example`, `example in section ${i + 1}`, s.example);
      }
      if (s.kind === "exercise" && s.exercise.type === "choice" && s.exercise.example) {
        add(
          "lesson",
          id,
          `sections.${i}.exercise.example`,
          `example of exercise "${s.exercise.id}"`,
          s.exercise.example,
        );
      }
    });
  }
  for (const project of content.projects) {
    project.steps.forEach((step, i) => {
      if (step.example) {
        jobs.push({
          kind: "project",
          id: project.slug,
          at: `steps.${i}.example`,
          label: `example of step "${step.id}"`,
          request: projectRequest(
            { ...project, entry: step.example.entry ?? project.entry, mode: step.example.mode },
            step.example.files,
          ),
        });
      }
    });
  }
  for (const term of content.glossary) {
    add("term", term.slug, "example", `example of term "${term.slug}"`, term.example);
  }
  return jobs;
}

/** Every runnable example (explain sections, concept steps, choice exercises, glossary) runs cleanly. */
export async function verifyExamplesRun(ctx: ExecutionContext): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const jobs = collectExamples(ctx.content);
  await Promise.all(
    jobs.map(async (job) => {
      const file = fileOf(ctx, job.kind, job.id);
      const report: Report = (at, message) => issues.push({ file, at, message, severity: "error" });
      const result = await attempt(ctx, report, job.at, job.label, () => ctx.host.run(job.request));
      if (result && result.errors.length > 0) {
        report(job.at, `${job.label}: ${describeError(result.errors[0]!)}`);
      }
    }),
  );
  return sortIssues(issues);
}

function sortIssues(issues: ContentIssue[]): ContentIssue[] {
  return issues.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      (a.at ?? "").localeCompare(b.at ?? "", undefined, { numeric: true }) ||
      a.message.localeCompare(b.message),
  );
}

/** True when the content has anything for the execution pass to run. */
export function hasExecutableContent(content: Content): boolean {
  return (
    content.lessons.length > 0 ||
    content.projects.length > 0 ||
    content.challenges.length > 0 ||
    content.glossary.length > 0
  );
}

/**
 * Entry point used by the validator. With no host (`--no-exec`) or nothing to run it returns
 * no issues and never starts the host. `only` (from `--only`, lib/content/scope.ts) limits the
 * pass to items whose source file it accepts.
 */
export async function runExecutionChecks(
  allContent: Content,
  sources: SourceMap,
  host: ExecutionHost | null,
  options: { only?: (file: string) => boolean } = {},
): Promise<ContentIssue[]> {
  const content = options.only ? restrictContent(allContent, sources, options.only) : allContent;
  if (!host || !hasExecutableContent(content)) return [];
  let fatal: HostUnavailableError | undefined;
  const limiter = createLimiter(host.concurrency ?? 1);
  const ctx: ExecutionContext = {
    content,
    sources,
    host,
    limit: (fn) =>
      limiter(async () => {
        if (fatal) throw fatal;
        try {
          return await fn();
        } catch (error) {
          if (error instanceof HostUnavailableError) fatal ??= error;
          throw error;
        }
      }),
  };
  try {
    const groups = await Promise.all([
      ...content.lessons.map((l) => verifyExerciseSolutions(l, ctx)),
      ...content.lessons.map((l) => verifyPredictions(l, ctx)),
      ...content.projects.map((p) => verifyProjectSteps(p, ctx)),
      ...content.challenges.map((c) => verifyChallengeSolution(c, ctx)),
      verifyExamplesRun(ctx),
    ]);
    return groups.flat();
  } catch (error) {
    if (error instanceof HostUnavailableError || fatal) {
      return [
        {
          file: "(execution)",
          message: `the execution pass could not run: ${(fatal ?? (error as Error)).message}. Use --no-exec to skip it.`,
          severity: "error",
        },
      ];
    }
    throw error;
  }
}
