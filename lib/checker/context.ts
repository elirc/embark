/**
 * Builds the `CheckContext` every checker receives, on top of the host-side `Sandbox`
 * (lib/runner/index.ts).
 *
 * Sandbox state: a sandbox keeps only its most recent run, and replaying DOM events changes it.
 * The context tracks that state so each checker sees what it expects:
 * - `callFn` calls into the base run (re-running it first if a later `run` replaced it).
 * - `runDomEvents` always starts from a clean base run, re-running the files when an earlier
 *   replay, call or `run` touched the sandbox.
 * - `run` starts another fresh run of different files (noHardcode, tests).
 */
import type { Program } from "acorn";
import type { DomEvent, Files } from "@/lib/content/schemas";
import type { Sandbox } from "@/lib/runner";
import type {
  EvalOperation,
  RunRequest,
  RunResult,
  RuntimeError,
  SerializedValue,
} from "@/lib/runner/types";
import { toSerialized } from "./equal";
import { parseSource, primaryScript, scriptSource } from "./parse";
import type {
  CallFnResult,
  CheckContext,
  ComputedStyles,
  DomEventsOptions,
  DomRunResult,
  ModuleOptions,
  ReadResult,
} from "./types";

function checkerError(message: string): RuntimeError {
  return { kind: "runtime", name: "Error", message };
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The `domEvents` operation, with its optional computed-`styles` request (milestone 2). */
type DomEventsOperation = Extract<EvalOperation, { op: "domEvents" }>;

export function createCheckContext(
  sandbox: Sandbox,
  request: RunRequest,
  result: RunResult,
): CheckContext {
  let runs = 0;
  const nextId = () => `${request.id}~${++runs}`;
  /** live: untouched since it ran; dirty: calls or events changed it; gone: replaced by `run`. */
  let base = { request, result, state: "live" as "live" | "dirty" | "gone" };

  const ensureBase = async (clean: boolean) => {
    if (base.state === "gone" || (clean && base.state === "dirty")) {
      const again = { ...request, id: nextId() };
      base = { request: again, result: await sandbox.run(again), state: "live" };
    }
    return base;
  };

  const parsed = new Map<string, Program | undefined>();
  const parse = (file: string): Program | undefined => {
    if (!parsed.has(file)) {
      const source = scriptSource(request.files, file);
      parsed.set(file, source === undefined ? undefined : parseSource(source));
    }
    return parsed.get(file);
  };
  const primary = primaryScript(request.files, request.entry);

  return {
    result,
    files: request.files,
    request,
    ast: primary ? parse(primary) : undefined,
    parse,

    async callFn(
      name: string,
      args: unknown[],
      options: ModuleOptions = {},
    ): Promise<CallFnResult> {
      try {
        const b = await ensureBase(false);
        b.state = "dirty";
        const reply = await sandbox.eval(b.result.id, {
          op: "call",
          fn: name,
          args: args.map(toSerialized),
          ...(options.file ? { file: options.file } : {}),
        });
        if (reply.op !== "call") throw new Error(`unexpected reply "${reply.op}"`);
        return { ...reply.outcome, console: reply.console, helperCalls: reply.helperCalls };
      } catch (error) {
        return {
          ok: false,
          error: checkerError(`The checker could not call ${name}: ${errorText(error)}`),
          console: [],
          helperCalls: [],
        };
      }
    },

    async read(name: string, options: ModuleOptions = {}): Promise<ReadResult> {
      try {
        const b = await ensureBase(false);
        const reply = await sandbox.eval(b.result.id, {
          op: "read",
          name,
          ...(options.file ? { file: options.file } : {}),
        });
        if (reply.op !== "read") throw new Error(`unexpected reply "${reply.op}"`);
        return reply.found && reply.value ? { found: true, value: reply.value } : { found: false };
      } catch (error) {
        return { found: false, error: `The checker could not read ${name}: ${errorText(error)}` };
      }
    },

    async runDomEvents(events: DomEvent[], options: DomEventsOptions = {}): Promise<DomRunResult> {
      const b = await ensureBase(true);
      b.state = "dirty";
      const op: DomEventsOperation = { op: "domEvents", events };
      if (options.styles) op.styles = options.styles;
      if (options.props) op.props = options.props;
      if (options.settle === false) op.settle = false;
      try {
        const reply = await sandbox.eval(b.result.id, op);
        if (reply.op !== "domEvents") throw new Error(`unexpected reply "${reply.op}"`);
        const styles: ComputedStyles | undefined = reply.styles;
        const errors = [...b.result.errors, ...reply.errors];
        // Content tooling pass 3: bindings read after the events, on the same run.
        let values: Record<string, SerializedValue> | undefined;
        if (options.reads?.length) {
          values = {};
          for (const name of options.reads) {
            const read = await sandbox.eval(b.result.id, {
              op: "read",
              name,
              ...(options.file ? { file: options.file } : {}),
            });
            if (read.op === "read" && read.found && read.value) values[name] = read.value;
          }
        }
        return {
          ...b.result,
          ok: errors.length === 0,
          console: [...b.result.console, ...reply.console],
          errors,
          dom: { html: reply.html },
          ...(styles ? { styles } : {}),
          ...(reply.props ? { props: reply.props } : {}),
          // The storage after the events; undefined when the runner does not report it, so a
          // check never mistakes the storage before the events for the storage after them.
          storage: reply.storage,
          ...(values ? { values } : {}),
          // Content tooling pass 4: every helper call since the run started, when reported.
          ...(reply.helperCalls
            ? { helperCalls: reply.helperCalls, helperCallsAfterEvents: reply.helperCalls }
            : {}),
        };
      } catch (error) {
        const errors = [
          ...b.result.errors,
          checkerError(`The page could not replay the events: ${errorText(error)}`),
        ];
        return { ...b.result, ok: false, errors };
      }
    },

    async run(files: Files, overrides = {}): Promise<RunResult> {
      base.state = "gone";
      return sandbox.run({ ...request, ...overrides, files, id: nextId() });
    },
  };
}
