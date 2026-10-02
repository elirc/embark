/**
 * A `Sandbox` over canned results, for checker unit tests that must not depend on the real
 * runner (milestone 2). `onRun` builds the RunResult for each request; `onEval` answers
 * `eval` operations. Every run and eval is recorded for assertions.
 */
import type { RunMode } from "@/lib/content/schemas";
import type { EvalReply, Sandbox } from "@/lib/runner";
import { serialize } from "@/lib/runner/serialize";
import type {
  ConsoleEntry,
  EvalOperation,
  HelperCall,
  RunRequest,
  RunResult,
  SerializedValue,
} from "@/lib/runner/types";

export const sv = (value: unknown): SerializedValue => serialize(value);

export function log(...args: unknown[]): ConsoleEntry {
  return { level: "log", args: args.map(sv) };
}

export function call(helper: string, fn: string, ...args: unknown[]): HelperCall {
  return { helper, fn, args: args.map(sv), at: 0 };
}

export const pen = (fn: string, ...args: unknown[]) => call("hoist/pen", fn, ...args);

export function runResult(partial: Partial<RunResult> = {}): RunResult {
  return {
    id: "run",
    ok: (partial.errors ?? []).length === 0,
    console: [],
    errors: [],
    helperCalls: [],
    exports: {},
    globals: {},
    durationMs: 1,
    ...partial,
  };
}

export class FakeSandbox implements Sandbox {
  readonly runs: RunRequest[] = [];
  readonly evals: { runId: string; op: EvalOperation }[] = [];
  disposed = false;

  constructor(
    readonly mode: RunMode,
    private readonly onRun: (request: RunRequest, index: number) => Partial<RunResult>,
    private readonly onEval?: (op: EvalOperation, request: RunRequest) => EvalReply,
  ) {}

  async run(request: RunRequest): Promise<RunResult> {
    this.runs.push(request);
    return { ...runResult(this.onRun(request, this.runs.length - 1)), id: request.id };
  }

  async eval(runId: string, op: EvalOperation): Promise<EvalReply> {
    this.evals.push({ runId, op });
    const request = this.runs.find((r) => r.id === runId);
    if (!request) throw new Error(`no run ${runId}`);
    if (!this.onEval) throw new Error("this fake sandbox does not answer eval");
    return this.onEval(op, request);
  }

  dispose(): void {
    this.disposed = true;
  }
}

/** A sandbox whose every run returns the same result. */
export const fixedSandbox = (
  result: Partial<RunResult>,
  onEval?: (op: EvalOperation, request: RunRequest) => EvalReply,
  mode: RunMode = "console",
) => new FakeSandbox(mode, () => result, onEval);
