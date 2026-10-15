/**
 * Checker contracts (SPEC section 7, "Check types"; SPEC 5.7, "Checking and feedback").
 *
 * A checker is a pure async function over a fresh run: it receives one `Check` from content
 * and a `CheckContext` built around the `RunResult` of running the learner's files, and
 * returns a `CheckResult`. Checkers never touch the live preview's state (SPEC 5.7).
 *
 * Milestone 3 implements one checker per check type and registers them in a
 * `CheckerRegistry`; `runTask` evaluates a task's checks in order and builds a `TaskResult`.
 */
import type { Program } from "acorn";
import type { Check, CheckOf, CheckType, DomEvent, Files } from "@/lib/content/schemas";
import type {
  CallOutcome,
  ConsoleEntry,
  HelperCall,
  RunRequest,
  RunResult,
  SerializedValue,
} from "@/lib/runner/types";

/** The verdict of one check. */
export interface CheckResult {
  pass: boolean;
  /**
   * On failure: the check's authored message, optionally followed by what was found
   * (e.g. 'Expected the console to show "Hello, Ada". Found: "Hello, ada"').
   * On success: a short confirmation suitable for the Tests tab.
   */
  message: string;
  /** What the check wanted, when there is a single value to show. */
  expected?: SerializedValue;
  /** What the run produced. */
  actual?: SerializedValue;
  /** Position of the check in its task's `checks` array. */
  checkIndex: number;
}

/** The verdict of a task (or exercise): passes only when every check passes. */
export interface TaskResult {
  pass: boolean;
  /** One result per check, in order. */
  results: CheckResult[];
  /** The first failing result; the UI shows only this one expanded (SPEC 5.7). */
  firstFailure?: CheckResult;
}

/** Outcome of calling a learner function, plus what that call printed and drew. */
export type CallFnResult = CallOutcome & {
  console: ConsoleEntry[];
  helperCalls: HelperCall[];
};

/**
 * Everything a checker may use. Built by the check runner (milestone 3) on top of the
 * runner (milestone 2). All functions operate on the same fresh sandbox the `result` came
 * from, except `run`, which starts another fresh one.
 */
export interface CheckContext {
  /** The fresh run of the learner's files. */
  result: RunResult;
  /** The learner's files exactly as run. */
  files: Files;
  /** The request that produced `result`; checkers that re-run (noHardcode, tests) start from it. */
  request: RunRequest;
  /**
   * The parsed entry file (acorn, ecmaVersion "latest", sourceType "module", locations on).
   * Undefined when the code does not parse; `result.errors` then holds the syntax error.
   */
  ast?: Program;
  /** Parse any learner file on demand (same options as `ast`). Undefined on syntax errors. */
  parse(file: string): Program | undefined;
  /**
   * Call a top-level or exported learner function by name with plain JavaScript `args`
   * (serialized for transport). Promises returned by the function are awaited. Content tooling
   * pass 4: `options.file` looks the function up in that learner module's exports instead.
   */
  callFn(name: string, args: unknown[], options?: ModuleOptions): Promise<CallFnResult>;
  /**
   * Content tooling pass 4: read the current value of a top-level binding or export of the base
   * run (`evalRequest {op: "read"}`), or of `options.file`'s exports. Never changes the run.
   */
  read(name: string, options?: ModuleOptions): Promise<ReadResult>;
  /**
   * Replay scripted events in the same sandbox and return the state afterwards (dom checks).
   * Each call starts from a clean copy of the run (the checker re-runs the files when earlier
   * events or a re-run changed the sandbox). `options.styles` asks for computed styles
   * (selector -> kebab-case properties); see DECISIONS.md, "Computed styles for dom checks".
   */
  runDomEvents(events: DomEvent[], options?: DomEventsOptions): Promise<DomRunResult>;
  /** Run a different set of files in a fresh sandbox with the same mode, helpers and fixtures. */
  run(files: Files, overrides?: Partial<Omit<RunRequest, "id" | "files">>): Promise<RunResult>;
}

/** Computed style values per selector: selector -> property -> value (first match only). */
export type ComputedStyles = Record<string, Record<string, string>>;

/** Content tooling pass 4: which learner module a `call` or `read` targets (default: the entry). */
export interface ModuleOptions {
  file?: string;
}

/** Content tooling pass 4: the outcome of `CheckContext.read`. */
export type ReadResult = { found: true; value: SerializedValue } | { found: false; error?: string };

export interface DomEventsOptions {
  /** Computed styles to report: selector -> kebab-case property names. */
  styles?: Record<string, string[]>;
  /** Content tooling pass 3: live element properties to report: selector -> property names. */
  props?: Record<string, string[]>;
  /**
   * Content tooling pass 3: top-level bindings (or exports) to read after the events, through
   * `evalRequest {op: "read"}` on the same run. Found values come back in `values`.
   */
  reads?: string[];
  /** Content tooling pass 4: the learner module whose exports `reads` are read from. */
  file?: string;
  /**
   * Content tooling pass 4: `false` snapshots right after the last event without settling
   * (`EvalOperation.domEvents.settle`). Default: settle, as the run itself does.
   */
  settle?: boolean;
}

/**
 * The state after replaying DOM events: the base run's result with the replay's console output
 * and errors appended, `dom.html` replaced by the snapshot, and `styles` when the runner
 * reports computed styles (optional protocol field, milestone 2). Content tooling pass 3 adds
 * `props` (requested live properties), `values` (requested bindings that were found) and
 * replaces `storage` with the storage after the events when the runner reports it. Content
 * tooling pass 4: `helperCalls` holds every call since the run started when the runner reports
 * them (`helperCallsAfterEvents` is then the same list; undefined with an older runtime).
 */
export type DomRunResult = RunResult & {
  styles?: ComputedStyles;
  props?: Record<string, Record<string, SerializedValue>>;
  values?: Record<string, SerializedValue>;
  helperCallsAfterEvents?: HelperCall[];
};

/** A checker for one check type. `checkIndex` is pre-filled by the caller into the result. */
export type Checker<C extends Check = Check> = (
  check: C,
  ctx: CheckContext,
) => Promise<CheckResult>;

/** One checker per check type; milestone 3 provides the implementation in `lib/checker/index.ts`. */
export type CheckerRegistry = { [T in CheckType]: Checker<CheckOf<T>> };

/**
 * A custom check in `lib/checker/custom/<name>.ts`. Custom checks receive the authored
 * `args` and the same context as built-in checkers.
 */
export type CustomCheckFn = (
  args: unknown[],
  ctx: CheckContext,
) => Promise<{ pass: boolean; message?: string; expected?: unknown; actual?: unknown }>;

/**
 * A named predicate for `helperCalls` checks (`{ predicate: "name", args }`), living in
 * `lib/checker/predicates/<name>.ts`. Receives only the calls to the check's helper.
 */
export type HelperCallPredicate = (
  calls: HelperCall[],
  args: unknown[],
) => { pass: boolean; actual?: string };
