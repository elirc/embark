/**
 * Host <-> sandbox protocol and run result shapes (SPEC section 4, "Code runner").
 *
 * The host (the app page) talks to a sandbox (a Web Worker in `console` mode, an
 * `<iframe sandbox="allow-scripts">` in `dom`/`canvas` mode) only through `postMessage`.
 * Every message carries `v: PROTOCOL_VERSION` and is validated on receipt with
 * `parseHostMessage` / `parseSandboxMessage`; anything that fails validation is dropped.
 *
 * Message flow
 *
 *   host                                   sandbox
 *    |  <-------------------- ready          (once, after boot)
 *    |  ping  -------------------->
 *    |  <-------------------- pong
 *    |  run {request}  ----------->          execute request.files from request.entry
 *    |  <-------------------- console*       streamed while running (live console panel)
 *    |  <-------------------- helperCall*    streamed (live preview description)
 *    |  <-------------------- error*         syntax / runtime / unhandled rejection ...
 *    |  <-------------------- domSnapshot    dom mode only, after the run settles
 *    |  <-------------------- done {result}  the complete RunResult (authoritative)
 *    |  evalRequest {call}  ------>          checker: call a learner function
 *    |  <-------------------- callResult
 *    |  evalRequest {read}  ------>          checker: read a binding after events
 *    |  <-------------------- evalResult
 *    |  evalRequest {domEvents} -->          checker: replay scripted events
 *    |  <-------------------- domSnapshot (with callId)
 *
 * Timeouts are enforced by the host: it terminates the worker (or tears down the iframe)
 * when `timeoutMs` elapses without `done`, and reports a `timeout` RuntimeError itself.
 *
 * Everything that crosses the boundary is JSON-safe: learner values are converted with
 * `serialize()` from `lib/runner/serialize.ts` into `SerializedValue`.
 */
import { z } from "zod";
import {
  DomEventSchema,
  FilePathSchema,
  FilesSchema,
  FixtureSchema,
  RunModeSchema,
  type DomEvent,
  type Files,
  type Fixture,
  type RunMode,
} from "@/lib/content/schemas-base"; // primitives only (milestone 12, performance)
import { TraceBatchSchema, TraceRecordingSchema } from "@/lib/tracer/schema";

export const PROTOCOL_VERSION = 1 as const;

/** Default and maximum run time (SPEC: the host terminates after 5 seconds). */
export const DEFAULT_TIMEOUT_MS = 5_000;
/** The loop guard throws once a single loop has run this long (SPEC: 3 seconds). */
export const LOOP_GUARD_MS = 3_000;
/** Console entries beyond this are dropped and `RunResult.truncated` is set. */
export const MAX_CONSOLE_ENTRIES = 1_000;

// ---------------------------------------------------------------------------
// SerializedValue: a JSON-safe, tagged picture of any JavaScript value
// ---------------------------------------------------------------------------

/**
 * A learner value made safe to send across `postMessage`, store and compare.
 *
 * - Containers (`array`, `object`, `map`, `set`) carry a numeric `id` unique within one
 *   serialization. A container met again (a cycle or a shared reference) becomes
 *   `{ type: "ref", id }`, which lets the console and memory view draw shared references.
 * - Non-finite numbers and `-0` keep their identity as strings in `number.value`.
 * - `truncated` marks containers cut short by the serializer's size limits.
 */
export type SerializedValue =
  | { type: "undefined" }
  | { type: "null" }
  | { type: "boolean"; value: boolean }
  | { type: "number"; value: number | "NaN" | "Infinity" | "-Infinity" | "-0" }
  | { type: "string"; value: string }
  | { type: "bigint"; value: string }
  /** `description` is the symbol's `toString()`, e.g. "Symbol(id)". */
  | { type: "symbol"; description: string }
  | { type: "function"; name: string; isClass?: boolean; isAsync?: boolean }
  | {
      type: "array";
      id: number;
      items: SerializedValue[];
      /** Real length; may exceed `items.length` when truncated. */
      length: number;
      truncated?: boolean;
    }
  | {
      type: "object";
      id: number;
      /** Constructor name when it is not plain `Object` (e.g. a class instance "Book"). */
      className?: string;
      entries: { key: string; value: SerializedValue }[];
      truncated?: boolean;
    }
  | {
      type: "map";
      id: number;
      entries: { key: SerializedValue; value: SerializedValue }[];
      size: number;
      truncated?: boolean;
    }
  | { type: "set"; id: number; values: SerializedValue[]; size: number; truncated?: boolean }
  /** `iso` is null for an invalid date. */
  | { type: "date"; iso: string | null }
  | { type: "regexp"; source: string; flags: string }
  | { type: "error"; name: string; message: string; stack?: string }
  | { type: "promise" }
  | { type: "element"; tag: string; id?: string; class?: string }
  | { type: "ref"; id: number }
  /** Anything else (WeakMap, typed arrays, proxies that throw ...): a short description. */
  | { type: "unknown"; description: string };

export type SerializedType = SerializedValue["type"];

export const SerializedValueSchema: z.ZodType<SerializedValue> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.object({ type: z.literal("undefined") }),
    z.object({ type: z.literal("null") }),
    z.object({ type: z.literal("boolean"), value: z.boolean() }),
    z.object({
      type: z.literal("number"),
      value: z.union([z.number(), z.enum(["NaN", "Infinity", "-Infinity", "-0"])]),
    }),
    z.object({ type: z.literal("string"), value: z.string() }),
    z.object({ type: z.literal("bigint"), value: z.string() }),
    z.object({ type: z.literal("symbol"), description: z.string() }),
    z.object({
      type: z.literal("function"),
      name: z.string(),
      isClass: z.boolean().optional(),
      isAsync: z.boolean().optional(),
    }),
    z.object({
      type: z.literal("array"),
      id: z.number().int(),
      items: z.array(SerializedValueSchema),
      length: z.number().int().min(0),
      truncated: z.boolean().optional(),
    }),
    z.object({
      type: z.literal("object"),
      id: z.number().int(),
      className: z.string().optional(),
      entries: z.array(z.object({ key: z.string(), value: SerializedValueSchema })),
      truncated: z.boolean().optional(),
    }),
    z.object({
      type: z.literal("map"),
      id: z.number().int(),
      entries: z.array(z.object({ key: SerializedValueSchema, value: SerializedValueSchema })),
      size: z.number().int().min(0),
      truncated: z.boolean().optional(),
    }),
    z.object({
      type: z.literal("set"),
      id: z.number().int(),
      values: z.array(SerializedValueSchema),
      size: z.number().int().min(0),
      truncated: z.boolean().optional(),
    }),
    z.object({ type: z.literal("date"), iso: z.string().nullable() }),
    z.object({ type: z.literal("regexp"), source: z.string(), flags: z.string() }),
    z.object({
      type: z.literal("error"),
      name: z.string(),
      message: z.string(),
      stack: z.string().optional(),
    }),
    z.object({ type: z.literal("promise") }),
    z.object({
      type: z.literal("element"),
      tag: z.string(),
      id: z.string().optional(),
      class: z.string().optional(),
    }),
    z.object({ type: z.literal("ref"), id: z.number().int() }),
    z.object({ type: z.literal("unknown"), description: z.string() }),
  ]),
);

// ---------------------------------------------------------------------------
// Run request and results
// ---------------------------------------------------------------------------

export const ConsoleLevelSchema = z.enum(["log", "warn", "error", "info", "table"]);
export type ConsoleLevel = z.output<typeof ConsoleLevelSchema>;

/** One console call. `line`/`file` point at the learner's source (after source mapping). */
export const ConsoleEntrySchema = z.object({
  level: ConsoleLevelSchema,
  args: z.array(SerializedValueSchema),
  file: z.string().optional(),
  line: z.number().int().min(1).optional(),
  /** Milliseconds since the run started (fake-clock time when the fake clock is on). */
  at: z.number().min(0).optional(),
});
export type ConsoleEntry = z.output<typeof ConsoleEntrySchema>;

/**
 * Error kinds:
 * - syntax:             the code does not parse (reported before anything runs).
 * - runtime:            an uncaught exception.
 * - timeout:            the host killed the run after `timeoutMs` (reported by the host).
 * - loopGuard:          a loop ran longer than LOOP_GUARD_MS and the guard stopped it.
 * - unhandledRejection: a promise rejected with no handler.
 * - stackOverflow:      "Maximum call stack size exceeded" (RangeError), classified separately.
 */
export const RuntimeErrorKindSchema = z.enum([
  "syntax",
  "runtime",
  "timeout",
  "loopGuard",
  "unhandledRejection",
  "stackOverflow",
]);
export type RuntimeErrorKind = z.output<typeof RuntimeErrorKindSchema>;

/** An error mapped back to the learner's source (`file`, 1-based `line`, 1-based `column`). */
export const RuntimeErrorSchema = z.object({
  kind: RuntimeErrorKindSchema,
  /** Error constructor name: "SyntaxError", "TypeError", "ReferenceError", ... */
  name: z.string(),
  message: z.string(),
  file: z.string().optional(),
  line: z.number().int().min(1).optional(),
  column: z.number().int().min(1).optional(),
  /** Stack with sandbox frames removed and positions mapped to learner files. */
  stack: z.string().optional(),
});
export type RuntimeError = z.output<typeof RuntimeErrorSchema>;

/** One recorded call into a helper library, e.g. `{ helper: "hoist/pen", fn: "move", args: [50] }`. */
export const HelperCallSchema = z.object({
  helper: z.string(),
  fn: z.string(),
  args: z.array(SerializedValueSchema),
  /** Milliseconds since the run started. Array order is call order. */
  at: z.number().min(0),
});
export type HelperCall = z.output<typeof HelperCallSchema>;

/** What the host asks the sandbox to run. */
export const RunRequestSchema = z.object({
  /** Correlates every message of this run. Unique per run (e.g. crypto.randomUUID()). */
  id: z.string().min(1),
  mode: RunModeSchema,
  files: FilesSchema,
  /** File executed first: a module in console/canvas mode, usually index.html in dom mode. */
  entry: FilePathSchema,
  /** Helper modules to expose under bare specifiers, e.g. ["hoist/pen"]. */
  helpers: z.array(z.string()),
  /** Mock fetch responses. With none, every fetch answers 404. */
  fixtures: z.array(FixtureSchema).optional(),
  /** Seed for Math.random. Unseeded when omitted. */
  seed: z.number().int().optional(),
  /** Replace setTimeout/setInterval/Date/performance.now with a fake clock that advances instantly. */
  fakeClock: z.boolean().optional(),
  /** Defaults to DEFAULT_TIMEOUT_MS. */
  timeoutMs: z.number().int().positive().optional(),
  /** Record a step-through trace (visualizer, milestone 7). */
  trace: z.boolean().optional(),
  /**
   * Key under which the localStorage shim persists, so each project keeps its own storage
   * (SPEC 6). Omit for an empty, throwaway store.
   */
  storageKey: z.string().optional(),
  /**
   * Milestone 2 (additive): initial contents of the `localStorage` shim. The host loads them
   * for `storageKey` and saves `RunResult.storage` (and later `storage` messages) back.
   */
  storage: z.record(z.string(), z.string()).optional(),
  /** Milestone 2 (additive): animate helper drawings (hoist/pen). Default true; checks pass false. */
  animate: z.boolean().optional(),
  /** Milestone 2 (additive): animation speed multiplier (1 = normal, 2 = twice as fast). */
  animationSpeed: z.number().positive().max(100).optional(),
});
export type RunRequest = z.output<typeof RunRequestSchema>;
export type RunRequestInput = z.input<typeof RunRequestSchema>;

/** The complete outcome of one run. The checker only ever reads this shape. */
export const RunResultSchema = z.object({
  id: z.string(),
  /** True when the run finished with no errors of any kind. */
  ok: z.boolean(),
  console: z.array(ConsoleEntrySchema),
  errors: z.array(RuntimeErrorSchema),
  helperCalls: z.array(HelperCallSchema),
  /** Exports of the entry module (console/canvas mode). */
  exports: z.record(z.string(), SerializedValueSchema),
  /**
   * Top-level bindings of the entry file (`const`, `let`, `var`, function and class
   * declarations), captured after the module body finishes. Feeds the `value` check.
   */
  globals: z.record(z.string(), SerializedValueSchema),
  /** dom mode: `document.documentElement.outerHTML` after the run settles. */
  dom: z.object({ html: z.string() }).optional(),
  /** canvas mode: plain-language description built from helperCalls (SPEC 5.18). */
  canvasDescription: z.string().optional(),
  durationMs: z.number().min(0),
  /** Console or helper-call output was cut at the limits. */
  truncated: z.boolean().optional(),
  /** Milestone 2 (additive): contents of the `localStorage` shim when the run finished. */
  storage: z.record(z.string(), z.string()).optional(),
  /**
   * Milestone 7 (additive): the step-through recording of a run with `trace: true`, assembled
   * by the host from the sandbox's `trace` messages (lib/tracer/types.ts, DECISIONS.md "Milestone 7").
   */
  trace: TraceRecordingSchema.optional(),
});
export type RunResult = z.output<typeof RunResultSchema>;

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

const v = z.literal(PROTOCOL_VERSION);

/** Requests the checker can make after a run, answered by callResult / evalResult / domSnapshot. */
export const EvalOperationSchema = z.discriminatedUnion("op", [
  /** Call a top-level or exported function (`fn` may be `obj.method`) with deserialized args. */
  z.object({
    op: z.literal("call"),
    fn: z.string().min(1),
    args: z.array(SerializedValueSchema),
    /**
     * Content tooling pass 4 (additive): the learner module whose exports `fn` is looked up in
     * (`"utils.js"`), instead of the entry modules' exports and top-level bindings.
     */
    file: z.string().min(1).optional(),
  }),
  /** Read the current value of a top-level binding or export. */
  z.object({
    op: z.literal("read"),
    name: z.string().min(1),
    /** Content tooling pass 4 (additive): read an export of this learner module instead. */
    file: z.string().min(1).optional(),
  }),
  /** Replay scripted DOM events (dom mode), then reply with a domSnapshot. */
  z.object({
    op: z.literal("domEvents"),
    events: z.array(DomEventSchema),
    /**
     * Milestone 2 (additive): computed styles to report afterwards, selector -> kebab-case
     * property names. The reply's `styles` carries `getComputedStyle` values for the first match
     * of each selector (selectors that match nothing are omitted).
     */
    styles: z.record(z.string(), z.array(z.string())).optional(),
    /**
     * Content tooling pass 3 (additive): live element properties to report afterwards,
     * selector -> property names (`{ "#name": ["value"] }`). The reply's `props` carries the
     * serialized `element[name]` of the first match (selectors that match nothing are omitted).
     */
    props: z.record(z.string(), z.array(z.string())).optional(),
    /**
     * Content tooling pass 4 (additive): `false` takes the snapshot right after the last event
     * (each event still lets queued promise jobs run) without settling: pending timers do not
     * fire, the fake clock does not advance and in-flight mock requests stay unanswered, so a
     * "Loading…" state is observable. Default: settle as the run itself does.
     */
    settle: z.boolean().optional(),
  }),
]);
export type EvalOperation = z.output<typeof EvalOperationSchema>;

// Host -> sandbox ----------------------------------------------------------------

export const PingMessageSchema = z.object({ v, type: z.literal("ping"), nonce: z.string() });
/**
 * Milestone 2 (additive): the host-prepared program (see `lib/runner/program.ts`). The host
 * parses, guards and links the files; the sandbox only creates blob URLs and imports them.
 */
const LineEditSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export const PreparedProgramSchema = z.object({
  modules: z.array(
    z.object({
      id: z.string(),
      file: z.string(),
      code: z.string(),
      links: z.array(
        z.object({
          start: z.number().int(),
          end: z.number().int(),
          edit: z.number().int(),
          kind: z.enum(["module", "helper"]),
          target: z.string(),
        }),
      ),
      edits: z.array(LineEditSchema),
    }),
  ),
  entries: z.array(z.string()),
  errors: z.array(
    z.object({
      kind: z.enum(["syntax", "runtime"]),
      name: z.string(),
      message: z.string(),
      file: z.string().optional(),
      line: z.number().int().optional(),
      column: z.number().int().optional(),
    }),
  ),
  warnings: z.array(
    z.object({
      message: z.string(),
      file: z.string().optional(),
      line: z.number().int().optional(),
    }),
  ),
});
export const RunMessageSchema = z.object({
  v,
  type: z.literal("run"),
  request: RunRequestSchema,
  /** Milestone 2 (additive). Sent by `createSandbox`; a sandbox given none links nothing. */
  program: PreparedProgramSchema.optional(),
});
/** Milestone 2 (additive): replay the canvas helpers' drawing animation from the start. */
export const ReplayMessageSchema = z.object({ v, type: z.literal("replay"), runId: z.string() });
export const EvalRequestMessageSchema = z.object({
  v,
  type: z.literal("evalRequest"),
  runId: z.string(),
  /** Correlates the reply. */
  callId: z.string(),
  request: EvalOperationSchema,
});

export const HostMessageSchema = z.discriminatedUnion("type", [
  PingMessageSchema,
  RunMessageSchema,
  EvalRequestMessageSchema,
  ReplayMessageSchema,
]);
export type HostMessage = z.output<typeof HostMessageSchema>;

// Sandbox -> host ----------------------------------------------------------------

export const ReadyMessageSchema = z.object({
  v,
  type: z.literal("ready"),
  mode: RunModeSchema,
});
export const PongMessageSchema = z.object({ v, type: z.literal("pong"), nonce: z.string() });
export const ConsoleMessageSchema = z.object({
  v,
  type: z.literal("console"),
  runId: z.string(),
  entry: ConsoleEntrySchema,
});
export const ErrorMessageSchema = z.object({
  v,
  type: z.literal("error"),
  runId: z.string(),
  error: RuntimeErrorSchema,
});
export const HelperCallMessageSchema = z.object({
  v,
  type: z.literal("helperCall"),
  runId: z.string(),
  call: HelperCallSchema,
});
export const DomSnapshotMessageSchema = z.object({
  v,
  type: z.literal("domSnapshot"),
  runId: z.string(),
  /** Present when this answers an evalRequest {op: "domEvents"}. */
  callId: z.string().optional(),
  html: z.string(),
  /** Console output and errors produced while replaying events. */
  console: z.array(ConsoleEntrySchema).default([]),
  errors: z.array(RuntimeErrorSchema).default([]),
  /** Milestone 2 (additive): computed styles requested by `domEvents.styles`. */
  styles: z.record(z.string(), z.record(z.string(), z.string())).optional(),
  /** Content tooling pass 3 (additive): live properties requested by `domEvents.props`. */
  props: z.record(z.string(), z.record(z.string(), SerializedValueSchema)).optional(),
  /**
   * Content tooling pass 3 (additive): the `localStorage` shim's contents when the snapshot was
   * taken (after replayed events), so checks can read what the page saved.
   */
  storage: z.record(z.string(), z.string()).optional(),
  /**
   * Content tooling pass 4 (additive): every helper call made since the run started, the run's
   * own calls first, then those made while the events were replayed (only on replies to
   * `evalRequest {op: "domEvents"}`).
   */
  helperCalls: z.array(HelperCallSchema).optional(),
});
export const CallOutcomeSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), value: SerializedValueSchema }),
  z.object({ ok: z.literal(false), error: RuntimeErrorSchema }),
]);
export type CallOutcome = z.output<typeof CallOutcomeSchema>;
/** Answer to evalRequest {op: "call"}. */
export const CallResultMessageSchema = z.object({
  v,
  type: z.literal("callResult"),
  runId: z.string(),
  callId: z.string(),
  outcome: CallOutcomeSchema,
  /** Console output and helper calls made during this call only. */
  console: z.array(ConsoleEntrySchema).default([]),
  helperCalls: z.array(HelperCallSchema).default([]),
});
/** Answer to evalRequest {op: "read"}. */
export const EvalResultMessageSchema = z.object({
  v,
  type: z.literal("evalResult"),
  runId: z.string(),
  callId: z.string(),
  found: z.boolean(),
  value: SerializedValueSchema.optional(),
});
/**
 * Milestone 2 (additive): the `localStorage` shim changed after `done` (for example a click in
 * the live preview saved a to-do). Carries the full contents so the host can persist them.
 */
export const StorageMessageSchema = z.object({
  v,
  type: z.literal("storage"),
  runId: z.string(),
  storage: z.record(z.string(), z.string()),
});
export const DoneMessageSchema = z.object({
  v,
  type: z.literal("done"),
  runId: z.string(),
  result: RunResultSchema,
});
/**
 * Milestone 7 (additive): a batch of step-through recording (steps, heap versions, event-loop
 * log) from a run with `trace: true`. Sent while the program runs and once more, with
 * `batch.final`, just before `done`. The host folds them into `RunResult.trace`.
 */
export const TraceMessageSchema = z.object({
  v,
  type: z.literal("trace"),
  runId: z.string(),
  batch: TraceBatchSchema,
});

export const SandboxToHostMessageSchema = z.discriminatedUnion("type", [
  ReadyMessageSchema,
  PongMessageSchema,
  ConsoleMessageSchema,
  ErrorMessageSchema,
  HelperCallMessageSchema,
  DomSnapshotMessageSchema,
  CallResultMessageSchema,
  EvalResultMessageSchema,
  DoneMessageSchema,
  StorageMessageSchema,
  TraceMessageSchema,
]);
export type SandboxToHostMessage = z.output<typeof SandboxToHostMessageSchema>;

/** Every protocol message, either direction. */
export const SandboxMessageSchema = z.union([HostMessageSchema, SandboxToHostMessageSchema]);
export type SandboxMessage = z.output<typeof SandboxMessageSchema>;
export type SandboxMessageType = SandboxMessage["type"];

/** Narrow a message union by `type`. */
export type MessageOf<T extends SandboxMessageType> = Extract<SandboxMessage, { type: T }>;

/** Validate a message received by the sandbox. Returns null for anything invalid. */
export function parseHostMessage(data: unknown): HostMessage | null {
  const parsed = HostMessageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** Validate a message received by the host. Returns null for anything invalid. */
export function parseSandboxMessage(data: unknown): SandboxToHostMessage | null {
  const parsed = SandboxToHostMessageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** Re-exported so runner code can import everything protocol-related from one module. */
export type { DomEvent, Files, Fixture, RunMode };
