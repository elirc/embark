/**
 * `call`: call a learner function with `args` and compare what it returns (promises are
 * awaited by the sandbox) or the error it throws.
 */
import type { CallCheck } from "@/lib/content/schemas";
import type { RuntimeError } from "@/lib/runner/types";
import { serializedEqual, toSerialized } from "../equal";
import { describeCall, describeValue, fail, joinFound, pass, runProblem } from "../feedback";
import { learnerFile } from "../parse";
import type { Checker } from "../types";
import { typeHint } from "./value";

/** True when an error from calling `fn` means the function does not exist. */
export function isMissingFunction(error: RuntimeError, fn: string): boolean {
  const root = fn.split(".")[0]!;
  const base = fn.split(".").pop() ?? fn;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (error.name === "ReferenceError" && error.message.startsWith(`${root} is not defined`)) {
    return true;
  }
  if (
    error.name === "TypeError" &&
    new RegExp(`\\b${esc(base)}\\b.*(?:is not a function|is not callable|is undefined)`).test(
      error.message,
    )
  ) {
    return true;
  }
  return /^(?:no|there is no) (?:function|top-level|binding|export)/i.test(error.message);
}

export const checkCall: Checker<CallCheck> = async (check, ctx) => {
  const args = check.args.map(toSerialized);
  const callText = describeCall(check.fn, args);
  // Content tooling pass 4: `file` targets another learner module's exports.
  if (check.file !== undefined && learnerFile(ctx.files, check.file) === undefined) {
    return fail(check.message, `there is no file called ${check.file}`);
  }
  const outcome = await ctx.callFn(check.fn, check.args, { file: check.file });
  const problem = runProblem(ctx.result);
  const missing = check.file
    ? `there is no function called \`${check.fn}\` exported from ${check.file}`
    : `there is no function called \`${check.fn}\``;

  if (check.throws) {
    if (outcome.ok) {
      return fail(
        check.message,
        joinFound(`${callText} returned ${describeValue(outcome.value)} instead of throwing`),
        { actual: outcome.value },
      );
    }
    const { name, messageIncludes } = check.throws;
    const err = outcome.error;
    // A missing function also "throws"; it must never count as the expected error.
    if (isMissingFunction(err, check.fn) && name !== err.name) {
      return fail(check.message, joinFound(missing, problem));
    }
    const nameOk = name === undefined || err.name === name;
    const messageOk = messageIncludes === undefined || err.message.includes(messageIncludes);
    if (nameOk && messageOk) return pass(`${callText} throws as expected.`);
    return fail(check.message, `${callText} threw ${err.name}: ${err.message}`);
  }

  const expected = toSerialized(check.expected);
  if (!outcome.ok) {
    if (isMissingFunction(outcome.error, check.fn)) {
      return fail(check.message, joinFound(missing, problem), { expected });
    }
    return fail(
      check.message,
      `${callText} threw ${outcome.error.name}: ${outcome.error.message}`,
      { expected },
    );
  }
  if (serializedEqual(outcome.value, expected, { tolerance: check.tolerance })) {
    return pass(`${callText} returns the expected value.`, { expected, actual: outcome.value });
  }
  return fail(
    check.message,
    `${callText} returned ${describeValue(outcome.value)}${typeHint(outcome.value, expected)}`,
    { expected, actual: outcome.value },
  );
};
