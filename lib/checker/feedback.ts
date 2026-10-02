/**
 * Building check messages (SPEC 5.7): every failure is the authored `message` followed by a
 * concrete "Found: …" clause that describes what the run produced, never what was expected.
 */
import { formatValue, truncateText } from "@/lib/runner/format";
import type { RunResult, RuntimeError, SerializedValue } from "@/lib/runner/types";
import type { CheckResult } from "./types";

/** Longest "Found:" clause shown to the learner. */
export const MAX_FOUND_LENGTH = 220;
/** Longest single value inside a "Found:" clause. */
export const MAX_VALUE_LENGTH = 120;

function sentence(text: string): string {
  const t = text.trim();
  return /[.!?]["'`)]*$/.test(t) ? t : `${t}.`;
}

/** The authored message plus "Found: …". */
export function withFound(message: string, found: string | undefined): string {
  if (!found) return sentence(message);
  return `${sentence(message)} Found: ${sentence(truncateText(found.trim(), MAX_FOUND_LENGTH))}`;
}

/** A failing result; `checkIndex` is filled in by `runTask`. */
export function fail(
  message: string,
  found: string | undefined,
  extra: { expected?: SerializedValue; actual?: SerializedValue } = {},
): CheckResult {
  return { pass: false, message: withFound(message, found), checkIndex: 0, ...extra };
}

/** A passing result with a short confirmation for the Tests tab. */
export function pass(
  message: string,
  extra: { expected?: SerializedValue; actual?: SerializedValue } = {},
): CheckResult {
  return { pass: true, message, checkIndex: 0, ...extra };
}

/** A value as it appears in feedback: strings quoted, long values cut. */
export function describeValue(value: SerializedValue): string {
  return formatValue(value, { quoteStrings: true, maxLength: MAX_VALUE_LENGTH });
}

/** `name(arg, arg)` with the arguments formatted as a learner would write them. */
export function describeCall(fn: string, args: readonly SerializedValue[]): string {
  return `${fn}(${args.map(describeValue).join(", ")})`;
}

/** One runtime error in plain words, with its line when known. */
export function describeError(error: RuntimeError): string {
  const where = error.line ? ` on line ${error.line}${error.file ? ` of ${error.file}` : ""}` : "";
  switch (error.kind) {
    case "syntax":
      return `the code could not run because of a syntax error${where} (${error.message})`;
    case "timeout":
      return "the program ran for too long and was stopped";
    case "loopGuard":
      return `a loop${where} kept running and was stopped`;
    case "stackOverflow":
      return `a function${where} kept calling itself until the program ran out of room`;
    case "unhandledRejection":
      return `a promise failed and nothing handled it (${error.name}: ${error.message})`;
    case "runtime":
      return `the program stopped${where} with ${error.name}: ${error.message}`;
  }
}

/** The first error of a run, as a clause to append to "Found:", or "" when the run was clean. */
export function runProblem(result: Pick<RunResult, "errors">): string {
  const first = result.errors[0];
  return first ? describeError(first) : "";
}

/** Join "Found:" parts: "x, and y". */
export function joinFound(...parts: (string | undefined | false)[]): string {
  const kept = parts.filter((p): p is string => typeof p === "string" && p.trim() !== "");
  return kept.join(", and ");
}

/** Round to at most one decimal place for readable coordinates. */
export function round1(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? "0" : String(r);
}
