/**
 * Map errors and console call sites from blob-URL modules back to learner files.
 *
 * A learner module runs from a URL like `blob:null/6f1c...`; its stack frames read
 * `at add (blob:null/6f1c...:3:9)`. The module table maps each blob URL to its file and the
 * line-preserving edits made to it, so line numbers carry over unchanged and columns are mapped
 * with `mapColumn`. Frames from the runtime (inline `about:srcdoc` script or the worker blob)
 * and helper wrapper modules are dropped.
 */
import { LOOP_GUARD_MESSAGE } from "../constants";
import { mapColumn, type LineEdit } from "../edits";
import type { RuntimeError, RuntimeErrorKind } from "../types";

export interface ModuleInfo {
  file: string;
  edits: LineEdit[];
}

export interface Frame {
  fn?: string;
  url: string;
  line: number;
  column: number;
}

export interface LearnerFrame {
  fn?: string;
  file: string;
  line: number;
  /** 1-based. */
  column: number;
}

/** Thrown by the loop guard. The name is what learners see. */
export class LoopGuardError extends Error {
  constructor(
    readonly file?: string,
    readonly line?: number,
  ) {
    super(LOOP_GUARD_MESSAGE);
    this.name = "LoopGuardError";
  }
}

const V8_FRAME = /^\s*at (?:(.+?) \()?(.+):(\d+):(\d+)\)?\s*$/;
const GECKO_FRAME = /^\s*(.*?)@(.+):(\d+):(\d+)\s*$/;

/** Parse V8 (`at fn (url:1:2)`) and Gecko/WebKit (`fn@url:1:2`) stack lines. */
export function parseStack(stack: string | undefined): Frame[] {
  if (!stack) return [];
  const frames: Frame[] = [];
  for (const raw of stack.split("\n")) {
    const m = V8_FRAME.exec(raw) ?? GECKO_FRAME.exec(raw);
    if (!m) continue;
    const fn = m[1]?.replace(/^async /, "") || undefined;
    frames.push({ fn, url: m[2]!, line: Number(m[3]), column: Number(m[4]) });
  }
  return frames;
}

export class ModuleTable {
  private readonly byUrl = new Map<string, ModuleInfo>();

  add(url: string, info: ModuleInfo): void {
    this.byUrl.set(url, info);
  }

  get(url: string): ModuleInfo | undefined {
    return this.byUrl.get(url);
  }

  get size(): number {
    return this.byUrl.size;
  }

  /** Map a frame to the learner's file, or undefined for runtime/helper frames. */
  mapFrame(frame: Frame): LearnerFrame | undefined {
    const info = this.byUrl.get(frame.url);
    if (!info) return undefined;
    const column = mapColumn(info.edits, frame.line, frame.column - 1) + 1;
    return { fn: frame.fn, file: info.file, line: frame.line, column };
  }

  learnerFrames(stack: string | undefined): LearnerFrame[] {
    const out: LearnerFrame[] = [];
    for (const frame of parseStack(stack)) {
      const mapped = this.mapFrame(frame);
      if (mapped) out.push(mapped);
    }
    return out;
  }

  /** Replace blob URLs in a message with file names. */
  rewriteMessage(message: string): string {
    let out = message;
    for (const [url, info] of this.byUrl) {
      if (out.includes(url)) out = out.split(url).join(info.file);
    }
    return out;
  }
}

export function formatStack(name: string, message: string, frames: LearnerFrame[]): string {
  const lines = [`${name}: ${message}`];
  for (const f of frames) {
    const where = `${f.file}:${f.line}:${f.column}`;
    lines.push(f.fn ? `    at ${f.fn} (${where})` : `    at ${where}`);
  }
  return lines.join("\n");
}

function isStackOverflow(error: unknown): boolean {
  return (
    (error instanceof RangeError ||
      (typeof error === "object" && error !== null && (error as Error).name === "RangeError")) &&
    /maximum call stack|too much recursion/i.test(String((error as Error).message))
  );
}

const STACK_OVERFLOW_HINT =
  "Maximum call stack size exceeded. A function kept calling itself (or other functions) without stopping. Check that your recursion has a base case that is always reached.";

/**
 * Turn anything thrown into a RuntimeError located in the learner's code.
 * `kind` overrides classification (e.g. "unhandledRejection").
 */
export function toRuntimeError(
  thrown: unknown,
  table: ModuleTable,
  kindOverride?: RuntimeErrorKind,
): RuntimeError {
  if (thrown instanceof LoopGuardError) {
    return {
      kind: "loopGuard",
      name: "LoopGuardError",
      message: thrown.message,
      ...(thrown.file ? { file: thrown.file } : {}),
      ...(thrown.line ? { line: thrown.line } : {}),
    };
  }
  const isErrorLike =
    typeof thrown === "object" &&
    thrown !== null &&
    typeof (thrown as Error).message === "string" &&
    typeof (thrown as Error).name === "string";
  if (!isErrorLike) {
    let text: string;
    try {
      text = typeof thrown === "string" ? thrown : (JSON.stringify(thrown) ?? String(thrown));
    } catch {
      text = String(thrown);
    }
    return { kind: kindOverride ?? "runtime", name: "Error", message: `Uncaught ${text}` };
  }
  const error = thrown as Error;
  const overflow = isStackOverflow(error);
  const kind: RuntimeErrorKind = overflow
    ? "stackOverflow"
    : (kindOverride ??
      (error.name === "SyntaxError" && table.learnerFrames(error.stack).length === 0
        ? "syntax"
        : "runtime"));
  const message = overflow ? STACK_OVERFLOW_HINT : table.rewriteMessage(error.message);
  let frames: LearnerFrame[] = [];
  try {
    frames = table.learnerFrames(error.stack);
  } catch {
    frames = [];
  }
  const first = frames[0];
  const out: RuntimeError = { kind, name: error.name || "Error", message };
  if (first) {
    out.file = first.file;
    out.line = first.line;
    out.column = first.column;
  }
  out.stack = formatStack(out.name, message, frames.slice(0, overflow ? 3 : 10));
  return out;
}
