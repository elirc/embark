/**
 * Console capture: replaces the sandbox's console methods so every call becomes a
 * ConsoleEntry (SPEC 4: "Capture console.log, warn, error and table").
 *
 * `emit` decides what to keep; once the run reaches MAX_CONSOLE_ENTRIES it returns early, so a
 * flood of a million calls costs one function call each and nothing crosses to the host.
 * Mapping: debug, dir, trace, count, the time and group methods -> log; assert -> error.
 *
 * Milestone 12 (additive): `console.trace()` prints its arguments (or "console.trace()") and,
 * when `options.captureTrace` is given, the learner frames of the call site below them, one
 * `    at fn (file:line:col)` line each, appended to the last string argument (or as a new last
 * argument). The executor passes a capture that maps `new Error().stack` to learner files.
 */
import type { ConsoleLevel } from "../types";

export type ConsoleEmit = (level: ConsoleLevel, args: unknown[]) => void;

export interface ConsoleOptions {
  /** Frame lines for the current call stack (learner files only), or "" for none. */
  captureTrace?: () => string;
}

/** Append trace lines below a console call's arguments (Milestone 12). */
export function withTrace(args: unknown[], trace: string): unknown[] {
  if (!trace) return args;
  const last = args.at(-1);
  if (typeof last === "string") return [...args.slice(0, -1), `${last}\n${trace}`];
  return [...args, `\n${trace}`];
}

export function installConsole(
  target: Console,
  emit: ConsoleEmit,
  options: ConsoleOptions = {},
): void {
  const counts = new Map<string, number>();
  const timers = new Map<string, number>();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const label = (value: unknown) => (value === undefined ? "default" : String(value));

  const methods: Record<string, (...args: unknown[]) => void> = {
    log: (...args) => emit("log", args),
    info: (...args) => emit("info", args),
    warn: (...args) => emit("warn", args),
    error: (...args) => emit("error", args),
    debug: (...args) => emit("log", args),
    dir: (value) => emit("log", [value]),
    dirxml: (...args) => emit("log", args),
    trace: (...args) => {
      const head = args.length ? args : ["console.trace()"];
      let trace = "";
      try {
        trace = options.captureTrace?.() ?? "";
      } catch {
        trace = "";
      }
      emit("log", withTrace(head, trace));
    },
    table: (...args) => emit("table", args),
    assert: (condition, ...args) => {
      if (!condition) emit("error", ["Assertion failed:", ...args]);
    },
    count: (name) => {
      const key = label(name);
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      emit("log", [`${key}: ${n}`]);
    },
    countReset: (name) => {
      counts.set(label(name), 0);
    },
    time: (name) => {
      timers.set(label(name), now());
    },
    timeLog: (name, ...args) => {
      const key = label(name);
      const start = timers.get(key);
      if (start !== undefined) emit("log", [`${key}: ${Math.round(now() - start)} ms`, ...args]);
    },
    timeEnd: (name) => {
      const key = label(name);
      const start = timers.get(key);
      if (start === undefined) return;
      timers.delete(key);
      emit("log", [`${key}: ${Math.round(now() - start)} ms`]);
    },
    group: (...args) => {
      if (args.length) emit("log", args);
    },
    groupCollapsed: (...args) => {
      if (args.length) emit("log", args);
    },
    groupEnd: () => {},
    clear: () => {},
  };
  for (const [name, fn] of Object.entries(methods)) {
    Object.defineProperty(target, name, {
      value: fn,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  }
}
