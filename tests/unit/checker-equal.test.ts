// @vitest-environment node
import { describe, expect, it } from "vitest";
import { argsEqual, serializedEqual, toSerialized, typeLabel } from "@/lib/checker/equal";
import { serialize } from "@/lib/runner/serialize";
import type { SerializedValue } from "@/lib/runner/types";

const eq = (a: unknown, e: unknown, tolerance?: number) =>
  serializedEqual(serialize(a), toSerialized(e), { tolerance });

describe("serializedEqual", () => {
  it("compares primitives", () => {
    expect(eq(1, 1)).toBe(true);
    expect(eq(1, "1")).toBe(false);
    expect(eq("a", "a")).toBe(true);
    expect(eq(true, false)).toBe(false);
    expect(eq(null, null)).toBe(true);
    expect(eq(undefined, undefined)).toBe(true);
    expect(eq(null, undefined)).toBe(false);
    expect(eq(5n, 5n)).toBe(true);
    expect(eq(Symbol("a"), Symbol("a"))).toBe(true);
  });

  it("handles NaN, -0, infinities and tolerance", () => {
    expect(eq(NaN, NaN)).toBe(true);
    expect(eq(NaN, 0)).toBe(false);
    expect(eq(0, NaN)).toBe(false);
    expect(eq(-0, 0)).toBe(true);
    expect(eq(0, -0)).toBe(false);
    expect(eq(-0, -0)).toBe(true);
    expect(eq(Infinity, Infinity)).toBe(true);
    expect(eq(Infinity, -Infinity, 1)).toBe(false);
    expect(eq(0.1 + 0.2, 0.3)).toBe(false);
    expect(eq(0.1 + 0.2, 0.3, 1e-9)).toBe(true);
  });

  it("compares objects ignoring key order and undefined values", () => {
    expect(eq({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true);
    expect(eq({ a: 1, c: undefined }, { a: 1 })).toBe(true);
    expect(eq({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(eq({ a: 1, b: 2 }, { a: 1, c: 2 })).toBe(false);
    expect(eq([1, 2], [1, 2, 3])).toBe(false);
    expect(eq([1, 2], [2, 1])).toBe(false);
  });

  it("matches class instances against plain objects unless a class name is expected", () => {
    class Book {
      constructor(public title: string) {}
    }
    expect(eq(new Book("Dune"), { title: "Dune" })).toBe(true);
    const expected: SerializedValue = {
      type: "object",
      id: 1,
      className: "Novel",
      entries: [{ key: "title", value: { type: "string", value: "Dune" } }],
    };
    expect(serializedEqual(serialize(new Book("Dune")), expected)).toBe(false);
  });

  it("compares Map and Set by content", () => {
    expect(
      eq(
        new Map([
          ["a", 1],
          ["b", 2],
        ]),
        new Map([
          ["b", 2],
          ["a", 1],
        ]),
      ),
    ).toBe(true);
    expect(eq(new Map([["a", 1]]), new Map([["a", 2]]))).toBe(false);
    expect(
      eq(
        new Map([["a", 1]]),
        new Map([
          ["a", 1],
          ["b", 1],
        ]),
      ),
    ).toBe(false);
    expect(eq(new Set([1, 2, 3]), new Set([3, 2, 1]))).toBe(true);
    expect(eq(new Set([1, 2]), new Set([1, 3]))).toBe(false);
    expect(eq(new Set([{ a: 1 }]), new Set([{ a: 1 }]))).toBe(true);
    expect(eq(new Map(), {})).toBe(false);
  });

  it("compares dates, regexps, errors, functions and elements", () => {
    expect(eq(new Date(0), new Date(0))).toBe(true);
    expect(eq(new Date(0), new Date(1))).toBe(false);
    expect(eq(/a/g, /a/g)).toBe(true);
    expect(eq(/a/g, /a/i)).toBe(false);
    expect(eq(new TypeError("x"), new TypeError("x"))).toBe(true);
    expect(eq(new TypeError("x"), new RangeError("x"))).toBe(false);
    expect(
      eq(
        function f() {},
        function f() {},
      ),
    ).toBe(true);
    const el: SerializedValue = { type: "element", tag: "li", class: "a" };
    expect(serializedEqual(el, { type: "element", tag: "li", class: "a" })).toBe(true);
    expect(serializedEqual(el, { type: "element", tag: "li" })).toBe(false);
    expect(serializedEqual({ type: "promise" }, { type: "promise" })).toBe(true);
    expect(
      serializedEqual({ type: "unknown", description: "x" }, { type: "unknown", description: "x" }),
    ).toBe(true);
  });

  it("follows shared references and terminates on cycles", () => {
    const shared = { n: 1 };
    expect(eq({ a: shared, b: shared }, { a: { n: 1 }, b: { n: 1 } })).toBe(true);
    const a: Record<string, unknown> = { v: 1 };
    a.self = a;
    const b: Record<string, unknown> = { v: 1 };
    b.self = b;
    expect(eq(a, b)).toBe(true);
    const c: Record<string, unknown> = { v: 2 };
    c.self = c;
    expect(eq(a, c)).toBe(false);
    expect(serializedEqual({ type: "ref", id: 5 }, { type: "null" })).toBe(false);
  });

  it("compares truncated containers on what was captured", () => {
    const big = Array.from({ length: 150 }, (_, i) => i);
    expect(serializedEqual(serialize(big), toSerialized(big))).toBe(true);
    const other = [...big];
    other[149] = -1;
    // The difference is past the captured items, so it cannot be seen.
    expect(serializedEqual(serialize(big), toSerialized(other))).toBe(true);
    other[3] = -1;
    expect(serializedEqual(serialize(big), toSerialized(other))).toBe(false);
  });
});

describe("argsEqual and typeLabel", () => {
  it("compares argument lists, ignoring trailing undefined", () => {
    expect(argsEqual([serialize(1), serialize(undefined)], [1])).toBe(true);
    expect(argsEqual([serialize(1)], [1, 2])).toBe(false);
    expect(argsEqual([serialize(0.30000000000000004)], [0.3], { tolerance: 1e-9 })).toBe(true);
  });

  it("names types in plain words", () => {
    expect(typeLabel(serialize("x"))).toBe("text");
    expect(typeLabel(serialize(1))).toBe("a number");
    expect(typeLabel(serialize([]))).toBe("an array");
    expect(typeLabel(serialize(new Map()))).toBe("a Map");
    expect(typeLabel(serialize(null))).toBe("null");
    expect(typeLabel({ type: "ref", id: 1 })).toBe("ref");
  });
});
