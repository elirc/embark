/**
 * An `ExecutionHost` built directly on a sandbox factory. It is what actually executes content:
 * - in the browser harness (`app/dev/check`), with the real runner's `createSandbox`; the
 *   Playwright host (`playwright-host.ts`) drives that page from Node;
 * - in unit tests, with a fake or Node-side sandbox.
 *
 * Every operation creates a fresh sandbox of the right mode and disposes it afterwards, so no
 * state leaks between items. Isomorphic: no Node APIs.
 */
import { runChallenge } from "@/lib/checker/challenge";
import { runExercise, type ExerciseSubmission } from "@/lib/checker/exercise";
import { runTask } from "@/lib/checker/run";
import type { Sandbox } from "@/lib/runner";
import type { RunMode } from "@/lib/content/schemas";
import type { ExecutionHost } from "./execution";

export type SandboxFactory = (mode: RunMode) => Sandbox;

function exerciseMode(exercise: Parameters<ExecutionHost["exercise"]>[0]): RunMode | null {
  return "mode" in exercise ? exercise.mode : null;
}

export function createSandboxHost(
  createSandbox: SandboxFactory,
  options: { concurrency?: number } = {},
): ExecutionHost {
  const withSandbox = async <T>(mode: RunMode, fn: (sandbox: Sandbox) => Promise<T>) => {
    const sandbox = createSandbox(mode);
    try {
      return await fn(sandbox);
    } finally {
      try {
        sandbox.dispose();
      } catch {
        // Disposing a broken sandbox must not hide the result.
      }
    }
  };

  return {
    concurrency: options.concurrency ?? 1,
    run: (request) => withSandbox(request.mode, (s) => s.run(request)),
    check: (request, checks) => withSandbox(request.mode, (s) => runTask(s, request, checks)),
    exercise: (exercise, submission: ExerciseSubmission) => {
      const mode = exerciseMode(exercise);
      const needsRun =
        mode !== null &&
        (exercise.type !== "order" || (exercise.checks.length > 0 && submission.kind === "order"));
      if (!needsRun || exercise.type === "choice") return runExercise(null, exercise, submission);
      return withSandbox(mode, (s) => runExercise(s, exercise, submission));
    },
    challenge: (challenge, code) => withSandbox("console", (s) => runChallenge(s, challenge, code)),
    close: async () => {},
  };
}
