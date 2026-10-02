/**
 * Challenges (SPEC 5.9): run the learner's code once, then call `functionName` for every
 * visible and hidden test case and compare the return value (deep equality, tiny numeric
 * tolerance for floating-point noise). Each case reports input, expected and actual values.
 */
import type { Case, Challenge } from "@/lib/content/schemas";
import type { Sandbox } from "@/lib/runner";
import type { ConsoleEntry, RuntimeError, SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized } from "./equal";
import { describeCall, describeError, describeValue } from "./feedback";
import { challengeRequest } from "./request";
import { createCheckContext } from "./context";
import { typeHint } from "./checks/value";

/** Floating-point noise allowed when comparing numbers (0.1 + 0.2 equals 0.3). */
export const CHALLENGE_TOLERANCE = 1e-9;

export interface ChallengeCaseResult {
  /** The authored label, or the call itself, e.g. `greet("Ada")`. */
  label: string;
  hidden: boolean;
  args: SerializedValue[];
  expected: SerializedValue;
  /** Undefined when the call threw. */
  actual?: SerializedValue;
  error?: RuntimeError;
  pass: boolean;
  /** One plain sentence: what was returned or thrown. */
  message: string;
  /** What the call printed. */
  console: ConsoleEntry[];
}

export interface ChallengeResult {
  pass: boolean;
  cases: ChallengeCaseResult[];
  /** A syntax error or an error thrown while the code first ran. */
  error?: RuntimeError;
  /** Console output of the first run (top-level code). */
  console: ConsoleEntry[];
}

export async function runChallenge(
  sandbox: Sandbox,
  challenge: Challenge,
  code: string,
): Promise<ChallengeResult> {
  const request = challengeRequest(challenge, code);
  const result = await sandbox.run(request);
  const ctx = createCheckContext(sandbox, request, result);
  const syntax = result.errors.find((e) => e.kind === "syntax");
  const all: { c: Case; hidden: boolean }[] = [
    ...challenge.visibleTests.map((c) => ({ c, hidden: false })),
    ...challenge.hiddenTests.map((c) => ({ c, hidden: true })),
  ];

  const cases: ChallengeCaseResult[] = [];
  for (const { c, hidden } of all) {
    const args = c.args.map(toSerialized);
    const expected = toSerialized(c.expected);
    const label = c.label ?? describeCall(challenge.functionName, args);
    const callText = describeCall(challenge.functionName, args);
    if (syntax) {
      cases.push({
        label,
        hidden,
        args,
        expected,
        error: syntax,
        pass: false,
        message: `Not run: ${describeError(syntax)}.`,
        console: [],
      });
      continue;
    }
    const out = await ctx.callFn(challenge.functionName, c.args);
    if (!out.ok) {
      cases.push({
        label,
        hidden,
        args,
        expected,
        error: out.error,
        pass: false,
        message: `${callText} threw ${out.error.name}: ${out.error.message}.`,
        console: out.console,
      });
      continue;
    }
    const ok = serializedEqual(out.value, expected, { tolerance: CHALLENGE_TOLERANCE });
    cases.push({
      label,
      hidden,
      args,
      expected,
      actual: out.value,
      pass: ok,
      message: ok
        ? `${callText} returned ${describeValue(out.value)}.`
        : `${callText} returned ${describeValue(out.value)}${typeHint(out.value, expected)}.`,
      console: out.console,
    });
  }

  return {
    pass: cases.length > 0 && cases.every((c) => c.pass),
    cases,
    ...(result.errors[0] ? { error: result.errors[0] } : {}),
    console: result.console,
  };
}
