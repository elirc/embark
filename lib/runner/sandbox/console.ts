/**
 * Console capture: replaces the sandbox's console methods so every call becomes a
 * ConsoleEntry (SPEC 4: "Capture console.log, warn, error and table").
 *
 * `emit` decides what to keep; once the run reaches MAX_CONSOLE_ENTRIES it returns early, so a
 * flood of a million calls costs one function call each and nothing crosses to the host.
 * Mapping: debug, dir, trace, count, the time and group methods -> log; assert -> error.
 */
import type { ConsoleLevel } from "../types";

export type ConsoleEmit = (level: ConsoleLevel, args: unknown[]) => void;

export function installConsole(target: Console, emit: ConsoleEmit): void {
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
    trace: (...args) => emit("log", args.length ? args : ["console.trace()"]),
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
