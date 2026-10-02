/**
 * Execution checks for `npm run validate:content` (SPEC section 7, "Content validator").
 *
 * TODO(M3): implement every hook below. Each runs content in the real sandbox inside
 * headless Chromium (Playwright), so validation uses exactly what learners use, and returns
 * one `ContentIssue` per failure. The validator awaits `runExecutionChecks` after the schema,
 * reference and standards passes; with no content these hooks have nothing to do.
 */
import type { Content, ContentIssue, SourceMap } from "./core";
import type { Challenge, Check, Lesson, Project } from "./schemas";
import type { RunRequest, RunResult } from "@/lib/runner/types";
import type { TaskResult } from "@/lib/checker/types";

/** What the hooks need from the sandbox host. Milestone 3 provides a Playwright-backed one. */
export interface ExecutionHost {
  /** Run files in a fresh sandbox and return the result. */
  run(request: RunRequest): Promise<RunResult>;
  /** Run files, then evaluate checks against that fresh run. */
  check(request: RunRequest, checks: Check[]): Promise<TaskResult>;
  /** Release the browser. */
  close(): Promise<void>;
}

export interface ExecutionContext {
  content: Content;
  sources: SourceMap;
  host: ExecutionHost;
}

/** TODO(M3): each exercise `solution` passes its checks; each `wrongExample` fails with a message. */
export async function verifyExerciseSolutions(
  _lesson: Lesson,
  _ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  return [];
}

/**
 * TODO(M3): each step's `filesAfter` passes that step's tasks, and the last step's
 * `filesAfter` equals `solutionFiles`.
 */
export async function verifyProjectSteps(
  _project: Project,
  _ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  return [];
}

/** TODO(M3): the challenge `solution` passes every visible and hidden test; so does `alternative.code`. */
export async function verifyChallengeSolution(
  _challenge: Challenge,
  _ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  return [];
}

/** TODO(M3): every runnable example (explain sections, concept steps, glossary) runs without errors or timeouts. */
export async function verifyExamplesRun(_ctx: ExecutionContext): Promise<ContentIssue[]> {
  return [];
}

/** TODO(M3): predict exercises' `answer` equals the real output of `starter`. */
export async function verifyPredictions(
  _lesson: Lesson,
  _ctx: ExecutionContext,
): Promise<ContentIssue[]> {
  return [];
}

/**
 * Entry point used by the validator. Returns no issues until milestone 3 provides a host;
 * `host` is null until then.
 */
export async function runExecutionChecks(
  content: Content,
  sources: SourceMap,
  host: ExecutionHost | null,
): Promise<ContentIssue[]> {
  if (!host) return [];
  const ctx: ExecutionContext = { content, sources, host };
  const issues: ContentIssue[] = [];
  for (const lesson of content.lessons) {
    issues.push(...(await verifyExerciseSolutions(lesson, ctx)));
    issues.push(...(await verifyPredictions(lesson, ctx)));
  }
  for (const project of content.projects) issues.push(...(await verifyProjectSteps(project, ctx)));
  for (const challenge of content.challenges) {
    issues.push(...(await verifyChallengeSolution(challenge, ctx)));
  }
  issues.push(...(await verifyExamplesRun(ctx)));
  return issues;
}
