/**
 * Value and heap capture for the recorder (runs inside the sandbox; dependency-free).
 *
 * - Primitives are copied (strings cut at TRACE_MAX_STRING).
 * - Objects, arrays, maps, sets, functions and classes become `{ type: "ref", id }`. The id comes
 *   from a WeakMap, so the same object keeps its id for the whole run: two variables that point
 *   at one array show the same id, and the memory view draws two arrows to one box.
 * - After each step the heap reachable from that step's variables is walked (breadth first, at
 *   most TRACE_MAX_HEAP_PER_STEP objects). An object whose contents differ from what was last
 *   recorded gets a new `HeapVersion` stamped with the step, so mutation shows as a version.
 * - Nothing here runs learner code: properties are read through their descriptors (getters are
 *   shown as "getter", never called), maps and sets are read with the built-in methods captured
 *   before the learner's code ran.
 */
import {
  TRACE_MAX_HEAP_PER_STEP,
  TRACE_MAX_HEAP_VERSIONS,
  TRACE_MAX_ITEMS,
  TRACE_MAX_STRING,
  type HeapContent,
  type HeapVersion,
  type TraceValue,
} from "./types";

type AnyFn = (...args: unknown[]) => unknown;

interface Builtins {
  Map?: MapConstructor;
  Set?: SetConstructor;
  WeakMap?: WeakMapConstructor;
  WeakSet?: WeakSetConstructor;
  Date?: DateConstructor;
  RegExp?: RegExpConstructor;
  Error?: ErrorConstructor;
  Promise?: PromiseConstructor;
  Node?: { new (): unknown; prototype: unknown };
  mapForEach?: AnyFn;
  setForEach?: AnyFn;
  mapSize?: AnyFn;
  setSize?: AnyFn;
  dateIso?: AnyFn;
  dateTime?: AnyFn;
  regexpToString?: AnyFn;
  fnToString: AnyFn;
  isView: (value: unknown) => boolean;
}

const gopd = Object.getOwnPropertyDescriptor;
const getProto = Object.getPrototypeOf;
const keysOf = Object.keys;
const isArray = Array.isArray;
const stringify = JSON.stringify;

function method(proto: object | undefined, name: string): AnyFn | undefined {
  const d = proto ? gopd(proto, name) : undefined;
  return d && typeof d.value === "function" ? (d.value as AnyFn) : undefined;
}

function getter(proto: object | undefined, name: string): AnyFn | undefined {
  const d = proto ? gopd(proto, name) : undefined;
  return d && typeof d.get === "function" ? (d.get as AnyFn) : undefined;
}

/** Capture the built-ins the recorder relies on before learner code can replace them. */
export function captureBuiltins(g: typeof globalThis): Builtins {
  const G = g as typeof globalThis & { Node?: Builtins["Node"] };
  return {
    Map: G.Map,
    Set: G.Set,
    WeakMap: G.WeakMap,
    WeakSet: G.WeakSet,
    Date: G.Date,
    RegExp: G.RegExp,
    Error: G.Error,
    Promise: G.Promise,
    Node: typeof G.Node === "function" ? G.Node : undefined,
    mapForEach: method(G.Map?.prototype, "forEach"),
    setForEach: method(G.Set?.prototype, "forEach"),
    mapSize: getter(G.Map?.prototype, "size"),
    setSize: getter(G.Set?.prototype, "size"),
    dateIso: method(G.Date?.prototype, "toISOString"),
    dateTime: method(G.Date?.prototype, "getTime"),
    regexpToString: method(G.RegExp?.prototype, "toString"),
    fnToString: Function.prototype.toString as AnyFn,
    isView: (value) => ArrayBuffer.isView(value),
  };
}

const isInstance = (value: object, ctor: unknown): boolean => {
  try {
    return typeof ctor === "function" && value instanceof (ctor as new () => unknown);
  } catch {
    return false;
  }
};

function dataValue(
  target: object,
  key: PropertyKey,
): { ok: true; value: unknown } | { ok: false; what: string } {
  let d: PropertyDescriptor | undefined;
  try {
    d = gopd(target, key);
  } catch {
    return { ok: false, what: "unreadable" };
  }
  if (!d) return { ok: false, what: "empty" };
  if ("value" in d) return { ok: true, value: d.value };
  return { ok: false, what: d.get ? "getter" : "setter" };
}

/** True when `value` might be a thenable (checked without calling any getter). */
export function mayBeThenable(value: unknown): boolean {
  if ((typeof value !== "object" && typeof value !== "function") || value === null) return false;
  let target: object | null = value as object;
  for (let depth = 0; target && depth < 50; depth++) {
    let d: PropertyDescriptor | undefined;
    try {
      d = gopd(target, "then");
    } catch {
      return true;
    }
    if (d) return "value" in d ? typeof d.value === "function" : true;
    try {
      target = getProto(target) as object | null;
    } catch {
      return true;
    }
  }
  return false;
}

export class HeapTracker {
  private readonly ids = new WeakMap<object, number>();
  private nextId = 1;
  private readonly lastSig = new Map<number, string>();
  private readonly firstStep = new Map<number, number>();
  versions = 0;
  truncated = false;

  constructor(private readonly b: Builtins) {}

  idOf(obj: object): number {
    let id = this.ids.get(obj);
    if (id === undefined) {
      id = this.nextId++;
      this.ids.set(obj, id);
    }
    return id;
  }

  private special(obj: object): string | undefined {
    const b = this.b;
    try {
      if (b.Date && isInstance(obj, b.Date)) {
        const time = b.dateTime ? (b.dateTime.call(obj) as number) : NaN;
        return Number.isNaN(time) || !b.dateIso
          ? "Invalid Date"
          : `Date ${String(b.dateIso.call(obj))}`;
      }
      if (b.RegExp && isInstance(obj, b.RegExp))
        return b.regexpToString ? String(b.regexpToString.call(obj)) : "RegExp";
      if (b.Error && isInstance(obj, b.Error)) {
        const name = dataValue(obj, "name");
        const message = dataValue(obj, "message");
        const ctorName = this.className(obj) ?? "Error";
        const n = name.ok && typeof name.value === "string" ? name.value : ctorName;
        const m = message.ok && typeof message.value === "string" ? message.value : "";
        return m ? `${n}: ${m}` : n;
      }
      if (b.Promise && isInstance(obj, b.Promise)) return "Promise";
      if (b.WeakMap && isInstance(obj, b.WeakMap)) return "WeakMap";
      if (b.WeakSet && isInstance(obj, b.WeakSet)) return "WeakSet";
      if (b.isView(obj)) return this.className(obj) ?? "typed array";
      if (b.Node && isInstance(obj, b.Node)) {
        const el = obj as { nodeName?: unknown; id?: unknown };
        const tag = typeof el.nodeName === "string" ? el.nodeName.toLowerCase() : "node";
        return typeof el.id === "string" && el.id ? `<${tag}#${el.id}>` : `<${tag}>`;
      }
    } catch {
      return "[unreadable]";
    }
    return undefined;
  }

  className(obj: object): string | undefined {
    try {
      const proto = getProto(obj) as object | null;
      if (!proto || proto === Object.prototype || proto === Array.prototype) return undefined;
      const d = gopd(proto, "constructor");
      const ctor = d && "value" in d ? (d.value as { name?: unknown }) : undefined;
      const name = typeof ctor === "function" ? ctor.name : undefined;
      return typeof name === "string" && name && name !== "Object" ? name : undefined;
    } catch {
      return undefined;
    }
  }

  /** A recorded value; objects are queued in `roots` for the heap walk. */
  value(input: unknown, roots: object[]): TraceValue {
    switch (typeof input) {
      case "undefined":
        return { type: "undefined" };
      case "boolean":
        return { type: "boolean", value: input };
      case "number":
        if (Number.isNaN(input)) return { type: "number", value: "NaN" };
        if (input === Infinity) return { type: "number", value: "Infinity" };
        if (input === -Infinity) return { type: "number", value: "-Infinity" };
        if (Object.is(input, -0)) return { type: "number", value: "-0" };
        return { type: "number", value: input };
      case "string":
        return input.length > TRACE_MAX_STRING
          ? { type: "string", value: input.slice(0, TRACE_MAX_STRING), truncated: true }
          : { type: "string", value: input };
      case "bigint":
        return { type: "bigint", value: input.toString() };
      case "symbol":
        return { type: "symbol", description: input.toString() };
      case "function":
        roots.push(input);
        return { type: "ref", id: this.idOf(input) };
      default: {
        if (input === null) return { type: "null" };
        const obj = input as object;
        const special = this.special(obj);
        if (special !== undefined) return { type: "special", description: special };
        roots.push(obj);
        return { type: "ref", id: this.idOf(obj) };
      }
    }
  }

  private keyText(value: TraceValue): string {
    switch (value.type) {
      case "string":
        return JSON.stringify(value.value);
      case "number":
      case "boolean":
      case "bigint":
        return String(value.value);
      case "symbol":
        return value.description;
      case "special":
        return value.description;
      case "ref":
        return `#${value.id}`;
      default:
        return value.type;
    }
  }

  /** Shallow contents of a heap object; child objects are queued in `queue`. */
  content(obj: object, queue: object[]): HeapContent {
    const b = this.b;
    if (typeof obj === "function") {
      let source = "";
      try {
        source = String(b.fnToString.call(obj));
      } catch {
        source = "";
      }
      const nameDesc = dataValue(obj, "name");
      const name =
        nameDesc.ok && typeof nameDesc.value === "string" && nameDesc.value
          ? nameDesc.value
          : "anonymous";
      return { type: /^class[\s{]/.test(source) ? "class" : "function", name };
    }
    if (isArray(obj)) {
      const length = (obj as unknown[]).length;
      const items: TraceValue[] = [];
      const limit = Math.min(length, TRACE_MAX_ITEMS);
      for (let i = 0; i < limit; i++) {
        const d = dataValue(obj, i);
        items.push(d.ok ? this.value(d.value, queue) : { type: "special", description: d.what });
      }
      const out: HeapContent = { type: "array", items, size: length };
      if (limit < length) out.truncated = true;
      return out;
    }
    if (b.Map && b.mapForEach && isInstance(obj, b.Map)) {
      const entries: NonNullable<HeapContent["entries"]> = [];
      const size = b.mapSize ? (b.mapSize.call(obj) as number) : 0;
      b.mapForEach.call(obj, (v: unknown, k: unknown) => {
        if (entries.length >= TRACE_MAX_ITEMS) return;
        const keyValue = this.value(k, queue);
        entries.push({ key: this.keyText(keyValue), keyValue, value: this.value(v, queue) });
      });
      const out: HeapContent = { type: "map", entries, size };
      if (entries.length < size) out.truncated = true;
      return out;
    }
    if (b.Set && b.setForEach && isInstance(obj, b.Set)) {
      const items: TraceValue[] = [];
      const size = b.setSize ? (b.setSize.call(obj) as number) : 0;
      b.setForEach.call(obj, (v: unknown) => {
        if (items.length < TRACE_MAX_ITEMS) items.push(this.value(v, queue));
      });
      const out: HeapContent = { type: "set", items, size };
      if (items.length < size) out.truncated = true;
      return out;
    }
    const entries: NonNullable<HeapContent["entries"]> = [];
    let keys: string[] = [];
    try {
      keys = keysOf(obj);
    } catch {
      keys = [];
    }
    const limit = Math.min(keys.length, TRACE_MAX_ITEMS);
    for (let i = 0; i < limit; i++) {
      const key = keys[i]!;
      const d = dataValue(obj, key);
      entries.push({
        key,
        value: d.ok ? this.value(d.value, queue) : { type: "special", description: d.what },
      });
    }
    const out: HeapContent = { type: "object", entries };
    const className = this.className(obj);
    if (className) out.className = className;
    if (limit < keys.length) out.truncated = true;
    return out;
  }

  /** Record new versions of every object reachable from `roots` whose contents changed. */
  walk(roots: object[], step: number, out: HeapVersion[]): void {
    const seen = new Set<number>();
    for (let i = 0; i < roots.length && seen.size < TRACE_MAX_HEAP_PER_STEP; i++) {
      const obj = roots[i]!;
      const id = this.idOf(obj);
      if (seen.has(id)) continue;
      seen.add(id);
      let content: HeapContent;
      try {
        content = this.content(obj, roots);
      } catch {
        content = { type: "object", entries: [], truncated: true };
      }
      const sig = stringify(content);
      if (this.lastSig.get(id) === sig) continue;
      if (this.versions >= TRACE_MAX_HEAP_VERSIONS) {
        this.truncated = true;
        continue;
      }
      this.lastSig.set(id, sig);
      if (!this.firstStep.has(id)) this.firstStep.set(id, step);
      this.versions++;
      out.push({ id, step, ...content });
    }
  }
}

/** A short key for "did this value change": refs compare by identity. */
export function valueKey(value: TraceValue): string {
  switch (value.type) {
    case "ref":
      return `r${value.id}`;
    case "undefined":
    case "null":
      return value.type;
    case "symbol":
    case "special":
      return `${value.type}:${value.description}`;
    default:
      return `${value.type}:${String(value.value)}`;
  }
}
