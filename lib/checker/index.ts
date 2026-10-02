/**
 * The checker (SPEC 5.7, 7 "Check types"): pure async checkers over a fresh run, the task
 * runner, the six exercise passing rules, challenges, and plain-language error explanations.
 * See lib/checker/README.md.
 */
export { checkers, evaluateCheck, evaluateChecks, runTask, toTaskResult } from "./run";
export { createCheckContext } from "./context";
export {
  assembleOrder,
  exerciseRequest,
  fillBlanks,
  normalizePrediction,
  orderFiles,
  predictedOutputOf,
  runExercise,
  toSubmission,
  type ExerciseSubmission,
} from "./exercise";
export {
  CHALLENGE_TOLERANCE,
  runChallenge,
  type ChallengeCaseResult,
  type ChallengeResult,
} from "./challenge";
export {
  buildRequest,
  challengeRequest,
  exampleRequest,
  forPreview,
  inferHelpers,
  projectRequest,
  newRunId,
  type RunSettings,
} from "./request";
export { argsEqual, serializedEqual, toSerialized, typeLabel } from "./equal";
export {
  explainError,
  explainOutputHints,
  ERROR_PATTERN_IDS,
  type ErrorExplanation,
  type OutputHint,
} from "./explain-error";
export { customChecks } from "./custom";
export { helperCallPredicates } from "./predicates";
export type * from "./types";

import type { Sandbox } from "@/lib/runner";
import type { RunRequest, RunResult } from "@/lib/runner/types";

/** Run a request fresh (no checks). Exposed for the dev harness and the validator. */
export function run(sandbox: Sandbox, request: RunRequest): Promise<RunResult> {
  return sandbox.run(request);
}
