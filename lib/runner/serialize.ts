/**
 * Convert any JavaScript value to a JSON-safe `SerializedValue` and back.
 *
 * Shared by the sandbox (console capture, exports, helper-call args) and the checker
 * (turning authored `expected` values into the same shape before comparing). It must stay
 * dependency-free and must not touch the DOM or Node APIs except through feature checks,
 * because milestone 2 bundles it into the sandbox.
 */
import type { SerializedValue } from "./types";

type Of<T extends SerializedValue["type"]> = Extract<SerializedValue, { type: T }>;

export interface SerializeOptions {
  /** Maximum nesting depth before containers are cut. Default 8. */
  maxDepth?: number;
  /** Maximum items per array/set/map and keys per object. Default 100. */
  maxItems?: number;
  /** Maximum string length; longer strings are cut and suffixed with "…". Default 10_000. */
  maxString?: number;
}

const DEFAULTS: Required<SerializeOptions> = { maxDepth: 8, maxItems: 100, maxString: 10_000 };

function isElementLike(
  value: object,
): value is { tagName: string; id?: string; className?: unknown } {
  return (
    typeof (value as { nodeType?: unknown }).nodeType === "number" &&
    typeof (value as { tagName?: unknown }).tagName === "string"
  );
}

function className(value: object): string | undefined {
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto === null || proto === Object.prototype) return undefined;
  const ctor = (proto as { constructor?: { name?: unknown } }).constructor;
  return typeof ctor?.name === "string" && ctor.name !== "Object" ? ctor.name : undefined;
}

export function serialize(input: unknown, options: SerializeOptions = {}): SerializedValue {
  const opts = { ...DEFAULTS, ...options };
  const seen = new Map<object, number>();
  let nextId = 1;

  const cut = (s: string) => (s.length > opts.maxString ? `${s.slice(0, opts.maxString)}…` : s);

  const walk = (value: unknown, depth: number): SerializedValue => {
    switch (typeof value) {
      case "undefined":
        return { type: "undefined" };
      case "boolean":
        return { type: "boolean", value };
      case "string":
        return { type: "string", value: cut(value) };
      case "bigint":
        return { type: "bigint", value: value.toString() };
      case "symbol":
        return { type: "symbol", description: value.toString() };
      case "number":
        if (Number.isNaN(value)) return { type: "number", value: "NaN" };
        if (value === Infinity) return { type: "number", value: "Infinity" };
        if (value === -Infinity) return { type: "number", value: "-Infinity" };
        if (Object.is(value, -0)) return { type: "number", value: "-0" };
        return { type: "number", value };
      case "function": {
        const source = Function.prototype.toString.call(value);
        const fn: Of<"function"> = { type: "function", name: value.name || "(anonymous)" };
        if (/^class[\s{]/.test(source)) fn.isClass = true;
        if (/^async[\s(]/.test(source)) fn.isAsync = true;
        return fn;
      }
    }
    if (value === null) return { type: "null" };
    const obj = value as object;

    const existing = seen.get(obj);
    if (existing !== undefined) return { type: "ref", id: existing };

    try {
      if (obj instanceof Date) {
        return { type: "date", iso: Number.isNaN(obj.getTime()) ? null : obj.toISOString() };
      }
      if (obj instanceof RegExp) return { type: "regexp", source: obj.source, flags: obj.flags };
      if (obj instanceof Error) {
        const err: Of<"error"> = { type: "error", name: obj.name, message: obj.message };
        if (typeof obj.stack === "string") err.stack = obj.stack;
        return err;
      }
      if (typeof Promise !== "undefined" && obj instanceof Promise) return { type: "promise" };
      if (isElementLike(obj)) {
        const el: Of<"element"> = { type: "element", tag: obj.tagName.toLowerCase() };
        if (obj.id) el.id = obj.id;
        if (typeof obj.className === "string" && obj.className) el.class = obj.className;
        return el;
      }

      const id = nextId++;
      seen.set(obj, id);
      const tooDeep = depth >= opts.maxDepth;

      if (Array.isArray(obj)) {
        const limit = tooDeep ? 0 : Math.min(obj.length, opts.maxItems);
        const items: SerializedValue[] = [];
        for (let i = 0; i < limit; i++) items.push(walk(obj[i], depth + 1));
        const out: Of<"array"> = { type: "array", id, items, length: obj.length };
        if (limit < obj.length) out.truncated = true;
        return out;
      }
      if (obj instanceof Map) {
        const entries: { key: SerializedValue; value: SerializedValue }[] = [];
        if (!tooDeep) {
          for (const [k, v] of obj) {
            if (entries.length >= opts.maxItems) break;
            entries.push({ key: walk(k, depth + 1), value: walk(v, depth + 1) });
          }
        }
        const out: Of<"map"> = { type: "map", id, entries, size: obj.size };
        if (entries.length < obj.size) out.truncated = true;
        return out;
      }
      if (obj instanceof Set) {
        const values: SerializedValue[] = [];
        if (!tooDeep) {
          for (const v of obj) {
            if (values.length >= opts.maxItems) break;
            values.push(walk(v, depth + 1));
          }
        }
        const out: Of<"set"> = { type: "set", id, values, size: obj.size };
        if (values.length < obj.size) out.truncated = true;
        return out;
      }
      if (ArrayBuffer.isView(obj) || obj instanceof WeakMap || obj instanceof WeakSet) {
        seen.delete(obj);
        return { type: "unknown", description: className(obj) ?? "Object" };
      }

      const keys = Object.keys(obj);
      const limit = tooDeep ? 0 : Math.min(keys.length, opts.maxItems);
      const entries: { key: string; value: SerializedValue }[] = [];
      for (let i = 0; i < limit; i++) {
        const key = keys[i]!;
        let v: unknown;
        try {
          v = (obj as Record<string, unknown>)[key];
        } catch (error) {
          v = error;
        }
        entries.push({ key, value: walk(v, depth + 1) });
      }
      const out: Of<"object"> = { type: "object", id, entries };
      const name = className(obj);
      if (name) out.className = name;
      if (limit < keys.length) out.truncated = true;
      return out;
    } catch {
      return { type: "unknown", description: "[unreadable value]" };
    }
  };

  return walk(input, 0);
}

/**
 * Rebuild a plain JavaScript value from a `SerializedValue`.
 * Shared references and cycles are restored. Functions, elements, promises and unknown
 * values cannot be rebuilt and become descriptive placeholders (strings).
 */
export function deserialize(input: SerializedValue): unknown {
  const byId = new Map<number, unknown>();

  const walk = (value: SerializedValue): unknown => {
    switch (value.type) {
      case "undefined":
        return undefined;
      case "null":
        return null;
      case "boolean":
      case "string":
        return value.value;
      case "number":
        switch (value.value) {
          case "NaN":
            return NaN;
          case "Infinity":
            return Infinity;
          case "-Infinity":
            return -Infinity;
          case "-0":
            return -0;
          default:
            return value.value;
        }
      case "bigint":
        return BigInt(value.value);
      case "symbol":
        return Symbol(value.description.replace(/^Symbol\((.*)\)$/, "$1"));
      case "date":
        return new Date(value.iso ?? NaN);
      case "regexp":
        return new RegExp(value.source, value.flags);
      case "error": {
        const err = new Error(value.message);
        err.name = value.name;
        return err;
      }
      case "array": {
        const arr: unknown[] = [];
        byId.set(value.id, arr);
        for (const item of value.items) arr.push(walk(item));
        return arr;
      }
      case "object": {
        const obj: Record<string, unknown> = {};
        byId.set(value.id, obj);
        // Assignment invokes the inherited __proto__ setter and loses an own data key.
        for (const { key, value: v } of value.entries)
          Object.defineProperty(obj, key, {
            value: walk(v),
            enumerable: true,
            writable: true,
            configurable: true,
          });
        return obj;
      }
      case "map": {
        const map = new Map<unknown, unknown>();
        byId.set(value.id, map);
        for (const { key, value: v } of value.entries) map.set(walk(key), walk(v));
        return map;
      }
      case "set": {
        const set = new Set<unknown>();
        byId.set(value.id, set);
        for (const v of value.values) set.add(walk(v));
        return set;
      }
      case "ref":
        return byId.get(value.id);
      case "function":
        return `[function ${value.name}]`;
      case "element":
        return `<${value.tag}>`;
      case "promise":
        return "[Promise]";
      case "unknown":
        return `[${value.description}]`;
    }
  };

  return walk(input);
}
