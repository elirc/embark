/**
 * Deep equality over `SerializedValue` graphs, used by the `value`, `call` and `helperCalls`
 * checks and by challenges.
 *
 * Rules
 * - Shared references and cycles (`{ type: "ref" }`) are followed; a pair of containers that is
 *   already being compared counts as equal, so cyclic graphs terminate.
 * - Numbers: `NaN` equals `NaN`; `0` equals `-0` unless the expected value is exactly `-0`;
 *   `tolerance` allows an absolute difference. Infinities must match exactly.
 * - Objects: key order does not matter and keys whose value is `undefined` are ignored (as
 *   `toEqual` does). A class name is compared only when the expected value has one, so a class
 *   instance equals a plain object with the same fields.
 * - Maps and Sets compare by content, ignoring insertion order.
 * - Arrays compare length and items; truncated containers are compared on what was captured.
 * - Dates by ISO time, regular expressions by source and flags, errors by name and message.
 */
import { serialize } from "@/lib/runner/serialize";
import type { SerializedValue } from "@/lib/runner/types";

type Container = Extract<SerializedValue, { type: "array" | "object" | "map" | "set" }>;

/** Serialize an authored value (from content) for comparison, without size limits. */
export function toSerialized(value: unknown): SerializedValue {
  return serialize(value, { maxDepth: 200, maxItems: 1_000_000, maxString: 10_000_000 });
}

function index(root: SerializedValue): Map<number, Container> {
  const byId = new Map<number, Container>();
  const stack: SerializedValue[] = [root];
  while (stack.length > 0) {
    const v = stack.pop()!;
    switch (v.type) {
      case "array":
        byId.set(v.id, v);
        stack.push(...v.items);
        break;
      case "object":
        byId.set(v.id, v);
        for (const e of v.entries) stack.push(e.value);
        break;
      case "map":
        byId.set(v.id, v);
        for (const e of v.entries) stack.push(e.key, e.value);
        break;
      case "set":
        byId.set(v.id, v);
        stack.push(...v.values);
        break;
      default:
        break;
    }
  }
  return byId;
}

export function numberOf(v: SerializedValue): number | undefined {
  if (v.type !== "number") return undefined;
  switch (v.value) {
    case "NaN":
      return NaN;
    case "Infinity":
      return Infinity;
    case "-Infinity":
      return -Infinity;
    case "-0":
      return -0;
    default:
      return v.value;
  }
}

export interface EqualOptions {
  /** Absolute tolerance for numbers. */
  tolerance?: number;
}

/** True when `actual` deep-equals `expected` under the rules above. */
export function serializedEqual(
  actual: SerializedValue,
  expected: SerializedValue,
  options: EqualOptions = {},
): boolean {
  const aIndex = index(actual);
  const eIndex = index(expected);
  const inProgress = new Set<string>();
  const tolerance = options.tolerance ?? 0;

  const deref = (v: SerializedValue, byId: Map<number, Container>): SerializedValue | undefined =>
    v.type === "ref" ? byId.get(v.id) : v;

  const eq = (aIn: SerializedValue, eIn: SerializedValue): boolean => {
    const a = deref(aIn, aIndex);
    const e = deref(eIn, eIndex);
    if (!a || !e) return false;
    if (a.type !== e.type) return false;
    switch (e.type) {
      case "undefined":
      case "null":
      case "promise":
        return true;
      case "boolean":
      case "string":
      case "bigint":
        return (a as typeof e).value === e.value;
      case "number": {
        const x = numberOf(a)!;
        const y = numberOf(e)!;
        if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) && Number.isNaN(y);
        if (e.value === "-0") return Object.is(x, -0);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return x === y;
        return tolerance > 0 ? Math.abs(x - y) <= tolerance : x === y;
      }
      case "symbol":
        return (a as typeof e).description === e.description;
      case "function": {
        const f = a as typeof e;
        return f.name === e.name && Boolean(f.isClass) === Boolean(e.isClass);
      }
      case "date":
        return (a as typeof e).iso === e.iso;
      case "regexp": {
        const r = a as typeof e;
        return r.source === e.source && r.flags === e.flags;
      }
      case "error": {
        const r = a as typeof e;
        return r.name === e.name && r.message === e.message;
      }
      case "element": {
        const r = a as typeof e;
        return (
          r.tag === e.tag && (r.id ?? "") === (e.id ?? "") && (r.class ?? "") === (e.class ?? "")
        );
      }
      case "unknown":
        return (a as typeof e).description === e.description;
      case "ref":
        return false;
      case "array":
      case "object":
      case "map":
      case "set": {
        const ac = a as Container;
        const key = `${ac.id}:${e.id}`;
        if (inProgress.has(key)) return true;
        inProgress.add(key);
        try {
          return containerEq(ac, e);
        } finally {
          inProgress.delete(key);
        }
      }
    }
  };

  const containerEq = (a: Container, e: Container): boolean => {
    switch (e.type) {
      case "array": {
        const arr = a as typeof e;
        if (arr.length !== e.length) return false;
        const n = Math.min(arr.items.length, e.items.length);
        if (!arr.truncated && !e.truncated && arr.items.length !== e.items.length) return false;
        for (let i = 0; i < n; i++) if (!eq(arr.items[i]!, e.items[i]!)) return false;
        return true;
      }
      case "object": {
        const obj = a as typeof e;
        if (e.className !== undefined && obj.className !== e.className) return false;
        const defined = (entries: typeof e.entries) =>
          entries.filter((x) => x.value.type !== "undefined");
        const ae = defined(obj.entries);
        const ee = defined(e.entries);
        if (!obj.truncated && !e.truncated && ae.length !== ee.length) return false;
        for (const { key, value } of ee) {
          const match = ae.find((x) => x.key === key);
          if (!match) {
            if (obj.truncated) continue;
            return false;
          }
          if (!eq(match.value, value)) return false;
        }
        return true;
      }
      case "map": {
        const map = a as typeof e;
        if (map.size !== e.size) return false;
        const used = new Set<number>();
        for (const entry of e.entries) {
          const i = map.entries.findIndex(
            (x, j) => !used.has(j) && eq(x.key, entry.key) && eq(x.value, entry.value),
          );
          if (i < 0) return Boolean(map.truncated || e.truncated);
          used.add(i);
        }
        return true;
      }
      case "set": {
        const set = a as typeof e;
        if (set.size !== e.size) return false;
        const used = new Set<number>();
        for (const value of e.values) {
          const i = set.values.findIndex((x, j) => !used.has(j) && eq(x, value));
          if (i < 0) return Boolean(set.truncated || e.truncated);
          used.add(i);
        }
        return true;
      }
    }
  };

  return eq(actual, expected);
}

/** Compare a recorded argument list with authored arguments (trailing `undefined`s ignored). */
export function argsEqual(
  actual: readonly SerializedValue[],
  expected: readonly unknown[],
  options: EqualOptions = {},
): boolean {
  const trimmed = [...actual];
  while (trimmed.length > expected.length && trimmed.at(-1)?.type === "undefined") trimmed.pop();
  if (trimmed.length !== expected.length) return false;
  return trimmed.every((a, i) => serializedEqual(a, toSerialized(expected[i]), options));
}

/** A plain-language name for a value's type, for "Found: … (text, not a number)" hints. */
export function typeLabel(v: SerializedValue): string {
  switch (v.type) {
    case "string":
      return "text";
    case "number":
      return "a number";
    case "boolean":
      return "true or false";
    case "array":
      return "an array";
    case "object":
      return v.className ? `a ${v.className} object` : "an object";
    case "map":
      return "a Map";
    case "set":
      return "a Set";
    case "function":
      return v.isClass ? "a class" : "a function";
    case "undefined":
      return "undefined";
    case "null":
      return "null";
    case "date":
      return "a date";
    case "bigint":
      return "a BigInt";
    case "promise":
      return "a promise";
    case "error":
      return "an error";
    default:
      return v.type;
  }
}
