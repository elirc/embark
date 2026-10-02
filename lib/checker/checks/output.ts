/**
 * `output`: the console output equals, contains or matches a pattern.
 * The text is rendered exactly as the console panel shows it (lib/runner/format.ts).
 */
import type { OutputCheck } from "@/lib/content/schemas";
import { describeOutput, formatConsole, normalizeOutput } from "@/lib/runner/format";
import { fail, joinFound, pass, runProblem } from "../feedback";
import type { Checker } from "../types";

/** A neutral nudge when the output is close: same words, different capitals or spacing. */
export function closenessHint(actual: string, expected: string): string | undefined {
  const squash = (s: string) => normalizeOutput(s, { ignoreWhitespace: true });
  if (actual.toLowerCase() === expected.toLowerCase()) {
    return "the letters match but some capitals differ";
  }
  if (squash(actual) === squash(expected)) return "the words match but the spacing differs";
  if (squash(actual).toLowerCase() === squash(expected).toLowerCase()) {
    return "the words match but the capitals and spacing differ";
  }
  const strip = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
  if (strip(actual) !== "" && strip(actual) === strip(expected)) {
    return "the words match but the punctuation differs";
  }
  const aLines = actual.split("\n").length;
  const eLines = expected.split("\n").length;
  if (actual !== "" && aLines !== eLines) {
    return `${aLines} line${aLines === 1 ? "" : "s"} where ${eLines} ${eLines === 1 ? "was" : "were"} expected`;
  }
  return undefined;
}

export const checkOutput: Checker<OutputCheck> = async (check, ctx) => {
  const raw = formatConsole(ctx.result.console, { levels: check.levels });
  const options = { ignoreWhitespace: check.ignoreWhitespace, ignoreCase: check.ignoreCase };
  const actual = normalizeOutput(raw, options);
  let ok: boolean;
  let hint: string | undefined;

  switch (check.mode) {
    case "equals": {
      const expected = normalizeOutput(check.expected, options);
      ok = actual === expected;
      if (!ok) hint = closenessHint(actual, expected);
      break;
    }
    case "contains": {
      const expected = normalizeOutput(check.expected, options);
      ok = actual.includes(expected);
      break;
    }
    case "matches": {
      let flags = check.flags ?? "";
      if (check.ignoreCase && !flags.includes("i")) flags += "i";
      let pattern: RegExp;
      try {
        pattern = new RegExp(check.expected, flags);
      } catch (error) {
        return fail(
          check.message,
          `the check's pattern is not a valid regular expression (${(error as Error).message})`,
        );
      }
      ok = pattern.test(actual);
      break;
    }
  }

  if (ok) return pass("The console output matches.");
  const shown = `${describeOutput(raw)}${hint ? ` (${hint})` : ""}`;
  return fail(check.message, joinFound(shown, runProblem(ctx.result)));
};
