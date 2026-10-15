/**
 * Passing rules for the six exercise types (SPEC 5.10):
 *
 * | type    | submission                     | passes when                                      |
 * | ------- | ------------------------------ | ------------------------------------------------ |
 * | code    | files                          | every check passes                               |
 * | fix     | files                          | every check passes                               |
 * | blanks  | files, or blank values         | the filled-in code passes every check            |
 * | predict | answer text                    | it matches the real output of the starter        |
 * | order   | line indices (+ indentation)   | it equals an accepted arrangement                |
 * | choice  | selected option ids            | the set equals `question.correct` exactly        |
 */
import { DEFAULT_ENTRY } from "@/lib/content/constants";
import type { Exercise, ExerciseOf, Files } from "@/lib/content/schemas";
import type { Sandbox } from "@/lib/runner";
import { describeOutput, formatConsole, normalizeOutput, quote } from "@/lib/runner/format";
import type { RunResult } from "@/lib/runner/types";
import { fail, pass } from "./feedback";
import { buildRequest } from "./request";
// Lazy (milestone 12): the check implementations load on the first runnable check.
import { runTask } from "./lazy";
import { toTaskResult } from "./result";
import type { TaskResult } from "./types";

/** What a learner hands in for an exercise. A plain `Files` object is accepted as `files`. */
export type ExerciseSubmission =
  | { kind: "files"; files: Files }
  | { kind: "blanks"; values: Record<string, string> }
  | { kind: "predict"; answer: string }
  | { kind: "order"; order: number[]; indents?: number[] }
  | { kind: "choice"; selected: string[] };

const SUBMISSION_KINDS = new Set(["files", "blanks", "predict", "order", "choice"]);

export function toSubmission(input: Files | ExerciseSubmission): ExerciseSubmission {
  const kind = (input as { kind?: unknown }).kind;
  if (typeof kind === "string" && SUBMISSION_KINDS.has(kind) && Object.keys(input).length <= 3) {
    const candidate = input as ExerciseSubmission;
    const shapeOk =
      (candidate.kind === "files" && typeof candidate.files === "object") ||
      (candidate.kind === "blanks" && typeof candidate.values === "object") ||
      (candidate.kind === "predict" && typeof candidate.answer === "string") ||
      (candidate.kind === "order" && Array.isArray(candidate.order)) ||
      (candidate.kind === "choice" && Array.isArray(candidate.selected));
    if (shapeOk) return candidate;
  }
  return { kind: "files", files: input as Files };
}

/** Replace every `{{id}}` marker in the starter files with the learner's text. */
export function fillBlanks(starter: Files, values: Record<string, string>): Files {
  const out: Files = {};
  for (const [path, source] of Object.entries(starter)) {
    out[path] = source.replace(/\{\{([A-Za-z0-9_-]+)\}\}/g, (marker, id: string) =>
      Object.prototype.hasOwnProperty.call(values, id) ? values[id]! : marker,
    );
  }
  return out;
}

type Runnable = ExerciseOf<"code" | "fix" | "blanks" | "predict">;

/** The run request for a runnable exercise and a set of files. */
export function exerciseRequest(exercise: Runnable | ExerciseOf<"order">, files: Files) {
  return buildRequest(
    files,
    {
      mode: exercise.mode,
      entry: exercise.entry,
      fixtures: "fixtures" in exercise ? exercise.fixtures : undefined,
      seed: "seed" in exercise ? exercise.seed : undefined,
      fakeClock: "fakeClock" in exercise ? exercise.fakeClock : undefined,
      storage: exercise.storage,
      storageKey: exercise.storageKey,
    },
    `ex-${exercise.id}`,
  );
}

/**
 * The text a predict exercise compares against: the console output, plus one
 * `Name: message` line per uncaught error (so "what happens?" predictions can name the error).
 */
export function predictedOutputOf(result: RunResult): string {
  const lines = [formatConsole(result.console)];
  for (const e of result.errors) lines.push(`${e.name}: ${e.message}`);
  return lines.filter((l) => l !== "").join("\n");
}

/** Predictions are compared with whitespace collapsed per line and blank lines ignored. */
export const normalizePrediction = (text: string) =>
  normalizeOutput(text, { ignoreWhitespace: true });

function single(result: ReturnType<typeof pass>): TaskResult {
  return toTaskResult([{ ...result, checkIndex: 0 }]);
}

const leadingSpaces = (line: string) => line.length - line.trimStart().length;

/** Assemble an order exercise's program from an arrangement (lines keep their indentation). */
export function assembleOrder(exercise: ExerciseOf<"order">, order: readonly number[]): string {
  return `${order.map((i) => exercise.lines[i] ?? "").join("\n")}\n`;
}

/** A minimal page that loads `file` as a module (dom-mode order puzzles without a page). */
export function orderPage(file: string): string {
  return `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8">\n    <title>Puzzle</title>\n  </head>\n  <body>\n    <script type="module" src="${file}"></script>\n  </body>\n</html>\n`;
}

/**
 * The files an order exercise's checks run against (content tooling pass 3): the authored
 * `files`, plus the arranged lines written to `file` (default: the entry). In dom mode, when the
 * lines go to a script and no page is given, `orderPage(file)` is the entry page.
 */
export function orderFiles(exercise: ExerciseOf<"order">, order: readonly number[]): Files {
  const entry = exercise.entry ?? DEFAULT_ENTRY[exercise.mode];
  const target = exercise.file ?? entry;
  const files: Files = { ...(exercise.files ?? {}) };
  files[target] = assembleOrder(exercise, order);
  if (exercise.mode === "dom" && target !== entry && files[entry] === undefined) {
    files[entry] = orderPage(target);
  }
  return files;
}

function checkOrder(
  exercise: ExerciseOf<"order">,
  order: readonly number[],
  indents: readonly number[] | undefined,
): ReturnType<typeof pass> {
  const message = "The lines are not in a working order yet.";
  const matching = exercise.accepted.find(
    (a) => a.length === order.length && a.every((n, i) => n === order[i]),
  );
  if (!matching) {
    const distractor = order.find((i) => !exercise.accepted.some((a) => a.includes(i)));
    if (distractor !== undefined) {
      return fail(
        message,
        `your arrangement uses a line the program does not need: ${quote(exercise.lines[distractor]?.trim() ?? "")}`,
      );
    }
    // How many leading lines agree with the closest accepted arrangement.
    const prefix = Math.max(
      ...exercise.accepted.map((a) => {
        let k = 0;
        while (k < a.length && k < order.length && a[k] === order[k]) k += 1;
        return k;
      }),
    );
    const shortest = Math.min(...exercise.accepted.map((a) => a.length));
    if (prefix === order.length && order.length < shortest) {
      return fail(
        message,
        `${order.length} line${order.length === 1 ? "" : "s"} placed so far, and the program needs more`,
      );
    }
    return fail(
      message,
      prefix === 0
        ? "the very first line is not one the program can start with"
        : `the first ${prefix} line${prefix === 1 ? " is" : "s are"} in a working order, but line ${prefix + 1} is not`,
    );
  }
  if (exercise.checkIndent) {
    const given = indents ?? order.map(() => 0);
    for (let i = 0; i < matching.length; i++) {
      const want = leadingSpaces(exercise.lines[matching[i]!]!);
      if ((given[i] ?? 0) !== want) {
        return fail(
          "The order is right, but the indentation is not.",
          `line ${i + 1} is indented ${given[i] ?? 0} spaces, so it sits ${(given[i] ?? 0) < want ? "outside" : "deeper inside"} the block it belongs to`,
        );
      }
    }
  }
  return pass("The lines are in a working order.");
}

function checkChoice(exercise: ExerciseOf<"choice">, selected: readonly string[]) {
  const q = exercise.question;
  const correct = new Set(q.correct);
  const chosen = new Set(selected);
  const wrong = [...chosen].find((id) => !correct.has(id));
  const missed = [...correct].filter((id) => !chosen.has(id));
  if (!wrong && missed.length === 0) {
    return pass(q.options.find((o) => correct.has(o.id))?.explanation ?? "Correct.");
  }
  if (chosen.size === 0) return fail("Pick an answer first.", undefined);
  if (wrong) {
    const option = q.options.find((o) => o.id === wrong);
    return fail(
      q.multi ? "Not quite: one of your picks is not right." : "Not quite.",
      option
        ? `you picked ${quote(option.text)}: ${option.explanation}`
        : `you picked an unknown option "${wrong}"`,
    );
  }
  return fail(
    "You are on the right track, but there is more to pick.",
    `${chosen.size} of the ${correct.size} correct answers picked`,
  );
}

/**
 * Check one exercise. Runnable types create a fresh run in `sandbox` (which must match the
 * exercise's mode); `choice` and plain `order` exercises do not touch the sandbox.
 */
export async function runExercise(
  sandbox: Sandbox | null,
  exercise: Exercise,
  input: Files | ExerciseSubmission,
): Promise<TaskResult> {
  const submission = toSubmission(input);
  const needSandbox = (mode: string): Sandbox => {
    if (!sandbox) throw new Error(`exercise "${exercise.id}" needs a ${mode} sandbox`);
    if (sandbox.mode !== mode) {
      throw new Error(
        `exercise "${exercise.id}" runs in ${mode} mode, but the sandbox is ${sandbox.mode}`,
      );
    }
    return sandbox;
  };

  switch (exercise.type) {
    case "code":
    case "fix":
    case "blanks": {
      let files: Files;
      if (submission.kind === "files") files = submission.files;
      else if (submission.kind === "blanks" && exercise.type === "blanks") {
        files = fillBlanks(exercise.starter, submission.values);
      } else {
        throw new Error(`a ${exercise.type} exercise takes files, not a ${submission.kind} answer`);
      }
      return runTask(needSandbox(exercise.mode), exerciseRequest(exercise, files), exercise.checks);
    }

    case "predict": {
      if (submission.kind !== "predict") {
        throw new Error(`a predict exercise takes an answer, not ${submission.kind}`);
      }
      const box = needSandbox(exercise.mode);
      const result = await box.run(exerciseRequest(exercise, exercise.starter));
      const real = predictedOutputOf(result);
      if (normalizePrediction(submission.answer) === normalizePrediction(real)) {
        return single(pass("Your prediction matches what the code prints."));
      }
      const caseOnly =
        normalizePrediction(submission.answer).toLowerCase() ===
        normalizePrediction(real).toLowerCase();
      return single(
        fail(
          "Your prediction does not match what the code prints.",
          `the code printed ${describeOutput(real)}${caseOnly ? " (only the capitals differ)" : ""}`,
        ),
      );
    }

    case "order": {
      if (submission.kind !== "order") {
        throw new Error(`an order exercise takes an arrangement, not ${submission.kind}`);
      }
      const verdict = checkOrder(exercise, submission.order, submission.indents);
      if (!verdict.pass || exercise.checks.length === 0) return single(verdict);
      const files = orderFiles(exercise, submission.order);
      return runTask(needSandbox(exercise.mode), exerciseRequest(exercise, files), exercise.checks);
    }

    case "choice": {
      if (submission.kind !== "choice") {
        throw new Error(`a choice exercise takes selected options, not ${submission.kind}`);
      }
      return single(checkChoice(exercise, submission.selected));
    }
  }
}
