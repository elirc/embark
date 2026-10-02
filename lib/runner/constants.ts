/**
 * Runner constants that the sandbox bundle needs.
 *
 * `lib/runner/types.ts` exports the same limits, but importing values from it would pull Zod
 * and the content schemas into the sandbox bundle. These copies are dependency-free; a unit
 * test keeps them equal to the ones in `types.ts`.
 */

export const PROTOCOL_VERSION = 1 as const;
export const DEFAULT_TIMEOUT_MS = 5_000;
export const LOOP_GUARD_MS = 3_000;
export const MAX_CONSOLE_ENTRIES = 1_000;
/** Helper calls beyond this are dropped and `RunResult.truncated` is set. */
export const MAX_HELPER_CALLS = 10_000;
/** Real-clock runs wait at most this long for pending timers and requests after the module body. */
export const SETTLE_CAP_MS = 3_000;
/** Fake-clock runs fire at most this many timers while fast-forwarding to idle. */
export const FAKE_CLOCK_MAX_FIRINGS = 10_000;
/** The fake clock starts here: Monday 6 January 2025, 09:00:00 UTC. */
export const FAKE_CLOCK_EPOCH = Date.UTC(2025, 0, 6, 9, 0, 0);
/** Origin the mock fetch serves (fixtures match `pathname + search` against it). */
export const MOCK_API_ORIGIN = "https://api.hoist.test";

/** Names of the globals the transforms and the sandbox runtime share. */
export const GLOBALS = {
  loopGuard: "__hoist$lg",
  bind: "__hoist$bind",
  dynamicImport: "__hoist$imp",
  helper: "__hoist$helper",
  /** Milestone 7 (additive): the step-through recorder (`lib/tracer/runtime.ts`). */
  trace: "__hoist$tr",
} as const;

export const LOOP_GUARD_MESSAGE =
  "This loop has been running for 3 seconds. Check that its condition eventually becomes false.";
