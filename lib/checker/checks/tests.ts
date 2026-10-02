/**
 * `tests`: the learner's tests (written with `hoist/test`) must pass against a correct
 * `implementation` and catch every `broken` one. Each Files set is overlaid on the learner's
 * files and run fresh.
 *
 * Results are read from the helper calls `hoist/test` records (DECISIONS.md, milestone 3):
 *   { helper: "hoist/test", fn: "testResult", args: [name, pass, message] }   per test
 *   { helper: "hoist/test", fn: "summary",    args: [passed, failed] }         once at the end
 */
import type { Files, TestsCheck } from "@/lib/content/schemas";
import { quote } from "@/lib/runner/format";
import type { HelperCall, RunResult } from "@/lib/runner/types";
import { describeError, fail, pass } from "../feedback";
import { num, str } from "../predicates/pen-sim";
import type { Checker } from "../types";

export const TEST_HELPER = "hoist/test";

export interface TestOutcome {
  name: string;
  pass: boolean;
  message: string;
}

export interface TestRun {
  results: TestOutcome[];
  summary?: { passed: number; failed: number };
  result: RunResult;
}

export function readTestRun(result: RunResult): TestRun {
  const calls = result.helperCalls.filter((c: HelperCall) => c.helper === TEST_HELPER);
  const results = calls
    .filter((c) => c.fn === "testResult")
    .map((c) => ({
      name: str(c.args[0]) ?? "(unnamed test)",
      pass: c.args[1]?.type === "boolean" && c.args[1].value,
      message: str(c.args[2]) ?? "",
    }));
  const summaryCall = calls.filter((c) => c.fn === "summary").at(-1);
  const summary = summaryCall
    ? { passed: num(summaryCall.args[0], 0), failed: num(summaryCall.args[1], 0) }
    : undefined;
  return { results, summary, result };
}

/** True when the tests noticed something wrong: a failing test, or the run broke. */
export function caughtProblem(run: TestRun): boolean {
  if (run.results.some((r) => !r.pass)) return true;
  if ((run.summary?.failed ?? 0) > 0) return true;
  return run.result.errors.length > 0;
}

const overlay = (learner: Files, over: Files): Files => ({ ...learner, ...over });

export const checkTests: Checker<TestsCheck> = async (check, ctx) => {
  const good = readTestRun(await ctx.run(overlay(ctx.files, check.implementation)));
  if (good.results.length === 0) {
    const why = good.result.errors[0] ? `, because ${describeError(good.result.errors[0])}` : "";
    return fail(check.message, `no tests ran${why}`);
  }
  const failed = good.results.find((r) => !r.pass);
  if (failed) {
    return fail(
      check.message,
      `your test ${quote(failed.name)} failed against a correct version${failed.message ? ` (${failed.message})` : ""}`,
    );
  }
  if (good.result.errors[0]) {
    return fail(
      check.message,
      `your tests passed, but ${describeError(good.result.errors[0])} against a correct version`,
    );
  }

  for (let i = 0; i < check.broken.length; i++) {
    const bad = readTestRun(await ctx.run(overlay(ctx.files, check.broken[i]!)));
    if (!caughtProblem(bad)) {
      const label = check.brokenLabels?.[i] ?? `broken version ${i + 1} of ${check.broken.length}`;
      return fail(check.message, `your tests all passed against ${label}`);
    }
  }
  const n = good.results.length;
  return pass(
    `${n} test${n === 1 ? "" : "s"} pass on the correct version and catch all ${check.broken.length} broken one${check.broken.length === 1 ? "" : "s"}.`,
  );
};
