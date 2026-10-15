// @vitest-environment node
import { describe, expect, it } from "vitest";
import { deserialize, serialize } from "@/lib/runner/serialize";
import { SerializedValueSchema } from "@/lib/runner/types";

describe("serialize", () => {
  it("tags primitives, including the ones JSON loses", () => {
    expect(serialize(undefined)).toEqual({ type: "undefined" });
    expect(serialize(null)).toEqual({ type: "null" });
    expect(serialize(NaN)).toEqual({ type: "number", value: "NaN" });
    expect(serialize(-Infinity)).toEqual({ type: "number", value: "-Infinity" });
    expect(serialize(-0)).toEqual({ type: "number", value: "-0" });
    expect(serialize(10n)).toEqual({ type: "bigint", value: "10" });
    expect(serialize(Symbol("id"))).toEqual({ type: "symbol", description: "Symbol(id)" });
  });

  it("describes functions and classes without their source", () => {
    expect(serialize(function greet() {})).toEqual({ type: "function", name: "greet" });
    expect(serialize(class Book {})).toEqual({ type: "function", name: "Book", isClass: true });
    expect(serialize(async () => 1)).toMatchObject({ type: "function", isAsync: true });
  });

  it("marks cycles and shared references with ref ids", () => {
    const shared = { n: 1 };
    const root: Record<string, unknown> = { a: shared, b: shared };
    root.self = root;
    const out = serialize(root);
    expect(out).toMatchObject({
      type: "object",
      id: 1,
      entries: [
        { key: "a", value: { type: "object", id: 2 } },
        { key: "b", value: { type: "ref", id: 2 } },
        { key: "self", value: { type: "ref", id: 1 } },
      ],
    });
  });

  it("handles Map, Set, Date, RegExp, Error and class instances", () => {
    class Point {
      constructor(public x: number) {}
    }
    expect(serialize(new Map([["k", 1]]))).toMatchObject({ type: "map", size: 1 });
    expect(serialize(new Set([1, 2]))).toMatchObject({ type: "set", size: 2 });
    expect(serialize(new Date(0))).toEqual({ type: "date", iso: "1970-01-01T00:00:00.000Z" });
    expect(serialize(new Date(NaN))).toEqual({ type: "date", iso: null });
    expect(serialize(/a+/gi)).toEqual({ type: "regexp", source: "a+", flags: "gi" });
    expect(serialize(new TypeError("bad"))).toMatchObject({
      type: "error",
      name: "TypeError",
      message: "bad",
    });
    expect(serialize(new Point(1))).toMatchObject({ type: "object", className: "Point" });
  });

  it("truncates large containers", () => {
    const out = serialize(
      Array.from({ length: 5 }, (_, i) => i),
      { maxItems: 2 },
    );
    expect(out).toMatchObject({ type: "array", length: 5, truncated: true });
    expect(out.type === "array" && out.items).toHaveLength(2);
  });

  it("always produces values that pass the protocol schema and survive JSON", () => {
    const value = {
      list: [1, "two", null, undefined, NaN],
      when: new Date(1),
      tags: new Set(["a"]),
    };
    const out = serialize(value);
    expect(SerializedValueSchema.safeParse(out).success).toBe(true);
    expect(JSON.parse(JSON.stringify(out))).toEqual(out);
  });
});

describe("deserialize", () => {
  it("preserves own prototype-named keys without changing the object prototype", () => {
    const value: Record<string, unknown> = Object.fromEntries([
      ["__proto__", 2],
      ["constructor", 4],
    ]);
    value.self = value;
    const back = deserialize(serialize(value)) as Record<string, unknown>;
    expect(Object.getPrototypeOf(back)).toBe(Object.prototype);
    expect(Object.keys(back)).toEqual(["__proto__", "constructor", "self"]);
    expect(Object.hasOwn(back, "__proto__")).toBe(true);
    expect(back["__proto__"]).toBe(2);
    expect(back.constructor).toBe(4);
    expect(back.self).toBe(back);
  });

  it("round-trips data values", () => {
    const shared = [1, 2];
    const value = {
      n: -0,
      big: 5n,
      list: shared,
      again: shared,
      map: new Map<unknown, unknown>([["a", new Set([1])]]),
      when: new Date(5),
      re: /x/g,
    };
    const back = deserialize(serialize(value)) as typeof value;
    expect(Object.is(back.n, -0)).toBe(true);
    expect(back.big).toBe(5n);
    expect(back.again).toBe(back.list);
    expect(back.map.get("a")).toEqual(new Set([1]));
    expect(back.when.getTime()).toBe(5);
    expect(back.re.flags).toBe("g");
  });
});
