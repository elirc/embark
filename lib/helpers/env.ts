/**
 * What the helper libraries may use from the sandbox, set once per run by the runtime.
 * Unit tests set their own (a fake document, a fake canvas, a fake fetch).
 */
import type { MockReply, MockRequest } from "@/lib/runner/sandbox/fetch";

export type HelperLogLevel = "log" | "info" | "warn" | "error";

export interface HelperEnv {
  mode: "console" | "dom" | "canvas";
  /** The page document (dom and canvas modes). Null in the console-mode worker. */
  document: Document | null;
  /** Animate drawings (hoist/pen). False for checks and reduced motion. */
  animate: boolean;
  /** Animation speed multiplier. */
  animationSpeed: number;
  /** Real animation frames (never the fake clock). */
  requestFrame?: (cb: (t: number) => void) => unknown;
  /** Real milliseconds. */
  now: () => number;
  /** Resolve after `ms` real milliseconds (never the fake clock). */
  delay: (ms: number) => Promise<void>;
  /** Run `hook` after the entry module finishes and before the run settles (hoist/test). */
  afterMain: (hook: () => Promise<void> | void) => void;
  /** Print to the learner's console (hoist/test results). */
  log: (level: HelperLogLevel, args: unknown[]) => void;
  /** The sandbox's (mock) fetch. */
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  /** Serve extra mock-API endpoints after the lesson's fixtures (hoist/api built-ins). */
  addFetchFallback: (fallback: (request: MockRequest) => MockReply | null) => void;
}

const defaultEnv: HelperEnv = {
  mode: "console",
  document: null,
  animate: false,
  animationSpeed: 1,
  now: () => Date.now(),
  delay: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  afterMain: () => {},
  log: () => {},
  fetch: (input, init) => fetch(input, init),
  addFetchFallback: () => {},
};

let current: HelperEnv = defaultEnv;

export function setHelperEnv(env: Partial<HelperEnv>): HelperEnv {
  current = { ...defaultEnv, ...env };
  return current;
}

export function helperEnv(): HelperEnv {
  return current;
}

/** Friendly argument checks shared by the helpers. */
export function describeValue(value: unknown): string {
  if (typeof value === "string")
    return `the text "${value.length > 20 ? `${value.slice(0, 20)}…` : value}"`;
  if (value === undefined) return "nothing (undefined)";
  if (value === null) return "null";
  if (typeof value === "number")
    return Number.isNaN(value) ? "NaN (not a number)" : `the number ${value}`;
  if (Array.isArray(value)) return "an array";
  return `a ${typeof value}`;
}

export function needNumber(fnCall: string, what: string, value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${fnCall} needs ${what}. It got ${describeValue(value)}.`);
  }
  return value;
}

export function needString(fnCall: string, what: string, value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${fnCall} needs ${what}. It got ${describeValue(value)}.`);
  }
  return value;
}
