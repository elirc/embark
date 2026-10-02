/**
 * The check runner: one checker per check type, and `runTask`, which runs the learner's files
 * fresh (never the live preview, SPEC 5.7) and evaluates a task's checks in order.
 */
import type { Check } from "@/lib/content/schemas";
import type { Sandbox } from "@/lib/runner";
import type { RunRequest } from "@/lib/runner/types";
import { checkCall } from "./checks/call";
import { checkCustom } from "./checks/custom";
import { checkDom } from "./checks/dom";
import { checkHelperCalls } from "./checks/helper-calls";
import { checkNoHardcode } from "./checks/no-hardcode";
import { checkOutput } from "./checks/output";
import { checkStorage } from "./checks/storage";
import { checkStructure } from "./checks/structure";
import { checkTests } from "./checks/tests";
import { checkValue } from "./checks/value";
import { createCheckContext } from "./context";
import { withFound } from "./feedback";
import type { CheckContext, CheckerRegistry, CheckResult, TaskResult } from "./types";

export const checkers: CheckerRegistry = {
  output: checkOutput,
  value: checkValue,
  call: checkCall,
  helperCalls: checkHelperCalls,
  dom: checkDom,
  structure: checkStructure,
  noHardcode: checkNoHardcode,
  tests: checkTests,
  custom: checkCustom,
  storage: checkStorage,
};

/** Evaluate one check; a checker that throws becomes a failed result, never an exception. */
export async function evaluateCheck(
  check: Check,
  ctx: CheckContext,
  checkIndex: number,
): Promise<CheckResult> {
  try {
    const checker = checkers[check.type] as (c: Check, x: CheckContext) => Promise<CheckResult>;
    const result = await checker(check, ctx);
    return { ...result, checkIndex };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      pass: false,
      message: withFound(check.message, `the checker could not finish (${reason})`),
      checkIndex,
    };
  }
}

/** Build a TaskResult from per-check results. */
export function toTaskResult(results: CheckResult[]): TaskResult {
  const firstFailure = results.find((r) => !r.pass);
  return {
    pass: results.length > 0 && !firstFailure,
    results,
    ...(firstFailure ? { firstFailure } : {}),
  };
}

/** Evaluate `checks` against an existing context (every check runs, in order). */
export async function evaluateChecks(
  checks: readonly Check[],
  ctx: CheckContext,
): Promise<TaskResult> {
  const results: CheckResult[] = [];
  for (let i = 0; i < checks.length; i++) results.push(await evaluateCheck(checks[i]!, ctx, i));
  return toTaskResult(results);
}

/**
 * Run `request` fresh in `sandbox` and evaluate `checks` against that run.
 * Every check is evaluated (the Tests tab lists them all); `firstFailure` is the one the UI
 * shows expanded. A task with no checks never passes.
 */
export async function runTask(
  sandbox: Sandbox,
  request: RunRequest,
  checks: readonly Check[],
): Promise<TaskResult> {
  const result = await sandbox.run(request);
  const ctx = createCheckContext(sandbox, request, result);
  return evaluateChecks(checks, ctx);
}
