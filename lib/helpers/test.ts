/**
 * hoist/test: a tiny test harness for track 9 and the `tests` check.
 *
 * `test(name, fn)` (alias `it`) registers a test; `describe(name, fn)` groups tests (names are
 * joined with " > "). Tests run one at a time, in order, after the module body finishes; async
 * tests are awaited (each may take up to TEST_TIMEOUT_MS). Results go to the console
 * ("✓ name" / "✗ name: message") and are recorded, for the checker, EXACTLY as:
 *
 *   { helper: "hoist/test", fn: "testResult", args: [name: string, pass: boolean, message: string] }
 *   ... one per test, then
 *   { helper: "hoist/test", fn: "summary", args: [passed: number, failed: number] }
 *
 * (`message` is "" for a passing test.) Registering tests and calling `expect` are not recorded.
 */
import { helperEnv } from "./env";
import { inspect } from "./inspect";
import { recorder } from "./record";

export const TEST_TIMEOUT_MS = 2_000;

export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssertionError";
  }
}

type TestFn = () => unknown;

/** Deep equality for toEqual: same shape and values; undefined properties are ignored. */
export function deepEqual(a: unknown, b: unknown, seen = new Map<object, object>()): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === "number" && typeof b === "number") return a === b;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (seen.get(a) === b) return true;
  seen.set(a, b);
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (a instanceof RegExp || b instanceof RegExp) return String(a) === String(b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !deepEqual(v, b.get(k), seen)) return false;
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i], seen));
  }
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const ka = Object.keys(ra).filter((k) => ra[k] !== undefined);
  const kb = Object.keys(rb).filter((k) => rb[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k) => Object.prototype.hasOwnProperty.call(rb, k) && deepEqual(ra[k], rb[k], seen),
  );
}

type Matcher = (...expected: unknown[]) => { pass: boolean; message: (not: boolean) => string };

function matchersFor(actual: unknown): Record<string, Matcher> {
  const show = (v: unknown) => inspect(v);
  const neg = (not: boolean) => (not ? " not" : "");
  const num = (name: string, v: unknown) => {
    if (typeof v !== "number" && typeof v !== "bigint") {
      throw new AssertionError(`${name} needs numbers, but got ${show(v)}.`);
    }
    return v as number;
  };
  return {
    toBe: (expected) => ({
      pass: Object.is(actual, expected),
      message: (not) =>
        !not && deepEqual(actual, expected)
          ? `Expected ${show(actual)} to be the same value as ${show(expected)}. They look equal but are different objects; use toEqual to compare contents.`
          : `Expected ${show(actual)}${neg(not)} to be ${show(expected)}.`,
    }),
    toEqual: (expected) => ({
      pass: deepEqual(actual, expected),
      message: (not) => `Expected ${show(actual)}${neg(not)} to equal ${show(expected)}.`,
    }),
    toBeTruthy: () => ({
      pass: Boolean(actual),
      message: (not) => `Expected ${show(actual)}${neg(not)} to be truthy.`,
    }),
    toBeFalsy: () => ({
      pass: !actual,
      message: (not) => `Expected ${show(actual)}${neg(not)} to be falsy.`,
    }),
    toBeNull: () => ({
      pass: actual === null,
      message: (not) => `Expected ${show(actual)}${neg(not)} to be null.`,
    }),
    toBeUndefined: () => ({
      pass: actual === undefined,
      message: (not) => `Expected ${show(actual)}${neg(not)} to be undefined.`,
    }),
    toBeDefined: () => ({
      pass: actual !== undefined,
      message: (not) => `Expected ${show(actual)}${neg(not)} to be defined.`,
    }),
    toBeGreaterThan: (n) => ({
      pass: num("toBeGreaterThan", actual) > num("toBeGreaterThan", n),
      message: (not) => `Expected ${show(actual)}${neg(not)} to be greater than ${show(n)}.`,
    }),
    toBeGreaterThanOrEqual: (n) => ({
      pass: num("toBeGreaterThanOrEqual", actual) >= num("toBeGreaterThanOrEqual", n),
      message: (not) =>
        `Expected ${show(actual)}${neg(not)} to be greater than or equal to ${show(n)}.`,
    }),
    toBeLessThan: (n) => ({
      pass: num("toBeLessThan", actual) < num("toBeLessThan", n),
      message: (not) => `Expected ${show(actual)}${neg(not)} to be less than ${show(n)}.`,
    }),
    toBeLessThanOrEqual: (n) => ({
      pass: num("toBeLessThanOrEqual", actual) <= num("toBeLessThanOrEqual", n),
      message: (not) =>
        `Expected ${show(actual)}${neg(not)} to be less than or equal to ${show(n)}.`,
    }),
    toBeCloseTo: (n, digits = 2) => {
      const a = num("toBeCloseTo", actual);
      const b = num("toBeCloseTo", n);
      const d = typeof digits === "number" ? digits : 2;
      return {
        pass: Math.abs(a - b) < Math.pow(10, -d) / 2,
        message: (not) =>
          `Expected ${show(a)}${neg(not)} to be close to ${show(b)} (to ${d} decimal places).`,
      };
    },
    toContain: (item) => {
      let pass: boolean;
      if (typeof actual === "string") pass = actual.includes(String(item));
      else if (Array.isArray(actual) || actual instanceof Set) pass = [...actual].includes(item);
      else
        throw new AssertionError(`toContain works on arrays and strings, but got ${show(actual)}.`);
      return {
        pass,
        message: (not) => `Expected ${show(actual)}${neg(not)} to contain ${show(item)}.`,
      };
    },
    toHaveLength: (n) => {
      const length = (actual as { length?: unknown } | null | undefined)?.length;
      if (typeof length !== "number")
        throw new AssertionError(
          `toHaveLength needs something with a length, but got ${show(actual)}.`,
        );
      return {
        pass: length === n,
        message: (not) =>
          `Expected ${show(actual)}${neg(not)} to have length ${show(n)}, but its length is ${length}.`,
      };
    },
    toMatch: (pattern) => {
      const text = String(actual);
      const pass = pattern instanceof RegExp ? pattern.test(text) : text.includes(String(pattern));
      return {
        pass,
        message: (not) => `Expected ${show(actual)}${neg(not)} to match ${show(pattern)}.`,
      };
    },
    toThrow: (expected) => {
      if (typeof actual !== "function") {
        throw new AssertionError(
          `toThrow needs a function to call, like expect(() => divide(1, 0)).toThrow(). It got ${show(actual)}.`,
        );
      }
      let thrown: unknown;
      let threw = false;
      try {
        (actual as () => unknown)();
      } catch (error) {
        threw = true;
        thrown = error;
      }
      return throwResult(threw, thrown, expected);
    },
  };
}

function throwResult(threw: boolean, thrown: unknown, expected: unknown) {
  const message = thrown instanceof Error ? thrown.message : String(thrown);
  let matches = threw;
  let want = "to throw an error";
  if (threw && expected !== undefined) {
    if (typeof expected === "string") {
      matches = message.includes(expected);
      want = `to throw an error whose message includes ${inspect(expected)}`;
    } else if (expected instanceof RegExp) {
      matches = expected.test(message);
      want = `to throw an error whose message matches ${String(expected)}`;
    } else if (typeof expected === "function") {
      matches = thrown instanceof (expected as new () => unknown);
      want = `to throw a ${(expected as { name?: string }).name || "matching"} error`;
    }
  }
  return {
    pass: matches,
    message: (not: boolean) =>
      not
        ? `Expected the function not ${want}, but it threw "${message}".`
        : threw
          ? `Expected the function ${want}, but it threw "${message}".`
          : `Expected the function ${want}, but it did not throw.`,
  };
}

export const MATCHERS = [
  "toBe",
  "toEqual",
  "toBeTruthy",
  "toBeFalsy",
  "toBeNull",
  "toBeUndefined",
  "toBeDefined",
  "toBeGreaterThan",
  "toBeGreaterThanOrEqual",
  "toBeLessThan",
  "toBeLessThanOrEqual",
  "toBeCloseTo",
  "toContain",
  "toHaveLength",
  "toMatch",
  "toThrow",
] as const;

export type Matchers = Record<(typeof MATCHERS)[number], (...args: unknown[]) => void>;
export type AsyncMatchers = Record<
  (typeof MATCHERS)[number],
  (...args: unknown[]) => Promise<void>
>;
export type Expectation = Matchers & {
  not: Matchers;
  resolves: AsyncMatchers;
  rejects: AsyncMatchers;
};

export function expect(actual: unknown): Expectation {
  const build = (value: unknown, not: boolean) => {
    const out: Record<string, (...args: unknown[]) => void> = {};
    for (const [name, matcher] of Object.entries(matchersFor(value))) {
      out[name] = (...args: unknown[]) => {
        const result = matcher(...args);
        if (result.pass === not) throw new AssertionError(result.message(not));
      };
    }
    return out;
  };
  const asyncBuild = (mode: "resolves" | "rejects", not: boolean) => {
    const out: Record<string, (...args: unknown[]) => Promise<void>> = {};
    for (const name of Object.keys(matchersFor(undefined))) {
      out[name] = async (...args: unknown[]) => {
        if (!actual || typeof (actual as Promise<unknown>).then !== "function") {
          throw new AssertionError(`.${mode} needs a promise, but got ${inspect(actual)}.`);
        }
        let value: unknown;
        try {
          value = await actual;
          if (mode === "rejects")
            throw new AssertionError(
              `Expected the promise to reject, but it resolved with ${inspect(value)}.`,
            );
        } catch (error) {
          if (error instanceof AssertionError) throw error;
          if (mode === "resolves")
            throw new AssertionError(
              `Expected the promise to resolve, but it rejected with "${error instanceof Error ? error.message : String(error)}".`,
            );
          if (name === "toThrow") {
            const result = throwResult(true, error, args[0]);
            if (result.pass === not) throw new AssertionError(result.message(not));
            return;
          }
          value = error;
        }
        build(value, not)[name]!(...args);
      };
    }
    return out;
  };
  const positive = build(actual, false);
  return Object.assign(positive, {
    not: build(actual, true),
    resolves: asyncBuild("resolves", false),
    rejects: asyncBuild("rejects", false),
  }) as unknown as Expectation;
}

export interface TestApi {
  test(name: string, fn: TestFn): void;
  it(name: string, fn: TestFn): void;
  describe(name: string, fn: () => void): void;
  expect: typeof expect;
}

export interface TestHarness extends TestApi {
  /** Run every registered test, record results and the summary. */
  run(): Promise<{ passed: number; failed: number }>;
}

export function createTestHarness(): TestHarness {
  const rec = recorder("hoist/test");
  const tests: { name: string; fn: TestFn }[] = [];
  const prefix: string[] = [];
  let running = false;

  const test = (name: string, fn: TestFn) => {
    if (typeof name !== "string")
      throw new TypeError(`test(name, fn) needs a name in quotes first. It got ${inspect(name)}.`);
    if (typeof fn !== "function")
      throw new TypeError(`test("${name}", fn) needs a function as its second argument.`);
    if (running)
      throw new Error(
        `test("${name}") was called while tests were running. Register tests at the top level of your file.`,
      );
    tests.push({ name: [...prefix, name].join(" > "), fn });
  };

  const timeout = () =>
    helperEnv()
      .delay(TEST_TIMEOUT_MS)
      .then(() => {
        throw new Error(
          `The test took longer than ${TEST_TIMEOUT_MS / 1000} seconds. Check for a promise that never settles.`,
        );
      });

  return {
    test,
    it: test,
    describe(name: string, fn: () => void) {
      if (typeof fn !== "function")
        throw new TypeError(`describe("${name}", fn) needs a function as its second argument.`);
      prefix.push(String(name));
      try {
        fn();
      } finally {
        prefix.pop();
      }
    },
    expect,
    async run() {
      running = true;
      let passed = 0;
      let failed = 0;
      const env = helperEnv();
      for (const t of tests) {
        let pass = true;
        let message = "";
        try {
          const result = t.fn();
          if (result && typeof (result as Promise<unknown>).then === "function") {
            await Promise.race([result as Promise<unknown>, timeout()]);
          }
        } catch (error) {
          pass = false;
          message = error instanceof Error ? error.message : `Uncaught ${inspect(error)}`;
        }
        if (pass) passed++;
        else failed++;
        rec("testResult", [t.name, pass, message]);
        env.log(pass ? "log" : "error", [pass ? `✓ ${t.name}` : `✗ ${t.name}: ${message}`]);
      }
      rec("summary", [passed, failed]);
      env.log(failed ? "error" : "log", [`${passed} passed, ${failed} failed`]);
      running = false;
      return { passed, failed };
    },
  };
}
