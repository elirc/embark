/**
 * `output`: the console output equals, contains or matches a pattern.
 * The text is rendered exactly as the console panel shows it (lib/runner/format.ts).
 */
import type { OutputCheck } from "@/lib/content/schemas";
import { describeOutput, formatConsole, normalizeOutput } from "@/lib/runner/format";
import { fail, joinFound, pass, runProblem } from "../feedback";
import type { Checker } from "../types";

const lines = (n: number) => `${n} line${n === 1 ? "" : "s"}`;
const isAre = (n: number) => (n === 1 ? "is" : "are");

/** Does `part` appear in `whole` at the start (or end), line for line? */
const startsWithLines = (whole: string[], part: string[]) => part.every((l, i) => whole[i] === l);
const endsWithLines = (whole: string[], part: string[]) =>
  part.every((l, i) => whole[whole.length - part.length + i] === l);

/**
 * A neutral nudge when the output is close, describing the learner's output in relation to the
 * expected one without revealing it. Both texts are already normalised (trailing spaces and
 * trailing blank lines dropped, so those never differ). In order:
 * - capitals only;
 * - line breaks only (the same text split into other lines, or joined onto one), with the
 *   expected and found line counts;
 * - with the same number of lines: indentation only, spacing only, capitals and spacing,
 *   punctuation only;
 * - with different numbers of lines: missing or extra lines at the end or the start, blank
 *   lines only;
 * - otherwise just the line counts when they differ.
 */
export function closenessHint(actual: string, expected: string): string | undefined {
  if (actual === "" || actual === expected) return undefined;
  const lower = (s: string) => s.toLowerCase();
  if (lower(actual) === lower(expected)) return "the letters match but some capitals differ";

  const a = actual.split("\n");
  const e = expected.split("\n");
  const counts = `expected ${lines(e.length)}, found ${a.length}`;
  const flat = (s: string) => s.replace(/\s+/g, " ").trim();

  if (a.length !== e.length) {
    const nonBlank = (l: string[]) => l.filter((x) => x.trim() !== "").join("\n");
    if (nonBlank(a) === nonBlank(e)) {
      return `the text matches but the blank lines differ: ${counts}`;
    }
    if (flat(actual) === flat(expected)) {
      return `the text matches but the line breaks differ: ${counts}`;
    }
    if (lower(flat(actual)) === lower(flat(expected))) {
      return `the text matches but the line breaks and some capitals differ: ${counts}`;
    }
    const letters = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
    if (letters(actual) !== "" && letters(actual) === letters(expected)) {
      return `the words match but the line breaks and punctuation differ: ${counts}`;
    }
    if (a.length < e.length) {
      const missing = e.length - a.length;
      if (startsWithLines(e, a)) {
        return `the first ${lines(a.length)} match, but ${lines(missing)} ${isAre(missing)} missing at the end`;
      }
      if (endsWithLines(e, a)) {
        return `the last ${lines(a.length)} match, but ${lines(missing)} ${isAre(missing)} missing at the start`;
      }
    } else {
      const extra = a.length - e.length;
      if (startsWithLines(a, e)) {
        return `the expected lines are all there, followed by ${extra} extra line${extra === 1 ? "" : "s"}`;
      }
      if (endsWithLines(a, e)) {
        return `the expected lines are all there, after ${extra} extra line${extra === 1 ? "" : "s"} at the start`;
      }
    }
    return `${lines(a.length)} where ${e.length} ${e.length === 1 ? "was" : "were"} expected`;
  }

  const squash = (s: string) =>
    s
      .replace(/[^\S\n]+/g, " ")
      .replace(/ ?\n ?/g, "\n")
      .trim();
  const unindent = (s: string) => s.replace(/^[^\S\n]+/gm, "");
  if (unindent(actual) === unindent(expected)) {
    return "the text matches but the indentation (spaces at the start of a line) differs";
  }
  if (squash(actual) === squash(expected)) return "the words match but the spacing differs";
  if (lower(squash(actual)) === lower(squash(expected))) {
    return "the words match but the capitals and spacing differ";
  }
  const strip = (s: string) =>
    s
      .split("\n")
      .map((l) => l.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase())
      .join("\n");
  if (strip(actual).replace(/\n/g, "") !== "" && strip(actual) === strip(expected)) {
    return "the words match but the punctuation differs";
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
