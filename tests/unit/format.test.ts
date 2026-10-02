// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  describeOutput,
  formatConsole,
  formatConsoleEntry,
  formatValue,
  normalizeOutput,
  quote,
  truncateText,
} from "@/lib/runner/format";
import { serialize } from "@/lib/runner/serialize";
import type { ConsoleEntry, SerializedValue } from "@/lib/runner/types";

const f = (v: unknown, quoteStrings = false) => formatValue(serialize(v), { quoteStrings });
const entry = (level: ConsoleEntry["level"], ...args: unknown[]): ConsoleEntry => ({
  level,
  args: args.map((a) => serialize(a)),
});

describe("formatValue", () => {
  it("prints primitives the way a console does", () => {
    expect(f("hi")).toBe("hi");
    expect(f("hi", true)).toBe('"hi"');
    expect(f(42)).toBe("42");
    expect(f(-0)).toBe("-0");
    expect(f(NaN)).toBe("NaN");
    expect(f(-Infinity)).toBe("-Infinity");
    expect(f(true)).toBe("true");
    expect(f(undefined)).toBe("undefined");
    expect(f(null)).toBe("null");
    expect(f(10n)).toBe("10n");
    expect(f(Symbol("id"))).toBe("Symbol(id)");
  });

  it("prints containers with nested strings quoted", () => {
    expect(f([1, "a", [true]])).toBe('[1, "a", [true]]');
    expect(f({ name: "Ada", "two words": 1 })).toBe('{ name: "Ada", "two words": 1 }');
    expect(f({})).toBe("{}");
    expect(f([])).toBe("[]");
    expect(f(new Map([["a", 1]]))).toBe('Map(1) { "a" => 1 }');
    expect(f(new Map())).toBe("Map(0) {}");
    expect(f(new Set([1, 2]))).toBe("Set(2) { 1, 2 }");
    expect(f(new Set())).toBe("Set(0) {}");
    class Book {
      title = "Dune";
    }
    expect(f(new Book())).toBe('Book { title: "Dune" }');
  });

  it("prints special objects", () => {
    expect(f(new Date("2024-01-02T03:04:05.000Z"))).toBe("2024-01-02T03:04:05.000Z");
    expect(f(new Date(NaN))).toBe("Invalid Date");
    expect(f(/a+b/gi)).toBe("/a+b/gi");
    expect(f(new TypeError("bad"))).toBe("TypeError: bad");
    expect(f([new RangeError("x")])).toBe("[[RangeError: x]]");
    expect(f(function greet() {})).toBe("[Function: greet]");
    expect(f(async function load() {})).toBe("[AsyncFunction: load]");
    expect(f(class Cart {})).toBe("[class Cart]");
    expect(f(Promise.resolve(1))).toBe("Promise {}");
    expect(formatValue({ type: "element", tag: "li", id: "a", class: "done" })).toBe(
      '<li id="a" class="done">',
    );
    expect(formatValue({ type: "unknown", description: "WeakMap" })).toBe("WeakMap");
  });

  it("follows shared references and marks cycles", () => {
    const shared = { x: 1 };
    expect(f({ a: shared, b: shared })).toBe("{ a: { x: 1 }, b: { x: 1 } }");
    const loop: Record<string, unknown> = { name: "loop" };
    loop.self = loop;
    expect(f(loop)).toBe('{ name: "loop", self: [Circular] }');
    const dangling: SerializedValue = { type: "ref", id: 99 };
    expect(formatValue(dangling)).toBe("[Circular]");
  });

  it("marks truncated containers and cuts long text", () => {
    expect(f(Array.from({ length: 105 }, (_, i) => i)).endsWith(", … 5 more]")).toBe(true);
    const obj = serialize(Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`k${i}`, i])));
    expect(formatValue(obj).endsWith(", … }")).toBe(true);
    expect(formatValue(serialize("abcdefghij"), { maxLength: 5 })).toBe("abcd…");
    expect(truncateText("abc", 0)).toBe("abc");
  });
});

describe("console text", () => {
  it("joins arguments with spaces and entries with newlines", () => {
    expect(formatConsole([entry("log", "a", 1, { b: 2 }), entry("warn", "w")])).toBe(
      "a 1 { b: 2 }\nw",
    );
    expect(formatConsole([entry("log", "a"), entry("error", "e")], { levels: ["error"] })).toBe(
      "e",
    );
  });

  it("applies format specifiers", () => {
    expect(formatConsoleEntry(entry("log", "%s is %d years", "Ada", 36.6))).toBe("Ada is 36 years");
    expect(formatConsoleEntry(entry("log", "%c styled", "color: red"))).toBe(" styled");
    expect(formatConsoleEntry(entry("log", "%i|%f|%o|%%", "12px", "1.5", "s"))).toBe(
      '12|1.5|"s"|%',
    );
    expect(formatConsoleEntry(entry("log", "%d %d", "x", true))).toBe("NaN NaN");
    expect(formatConsoleEntry(entry("log", "%s and %s", "one"))).toBe("one and %s");
    expect(formatConsoleEntry(entry("log", "%f", NaN))).toBe("NaN");
  });

  it("renders console.table as a text table", () => {
    const table = formatConsoleEntry(entry("table", [{ a: 1, b: "x" }, { a: 2 }]));
    expect(table.split("\n")).toEqual(["(index) | a | b", '0       | 1 | "x"', "1       | 2 |"]);
    expect(formatConsoleEntry(entry("table", { r: [1, 2], s: 3 }))).toContain("Values");
    expect(formatConsoleEntry(entry("table", 5))).toBe("5");
  });
});

describe("normalizeOutput and describeOutput", () => {
  it("normalises line endings, trailing space, case and whitespace", () => {
    expect(normalizeOutput("a  \r\nb\n\n")).toBe("a\nb");
    expect(normalizeOutput("  A   b \n\n c", { ignoreWhitespace: true })).toBe("A b\nc");
    expect(normalizeOutput("Hello", { ignoreCase: true })).toBe("hello");
  });

  it("describes output for Found clauses", () => {
    expect(describeOutput("")).toBe("nothing in the console");
    expect(describeOutput("hi")).toBe('"hi"');
    expect(describeOutput("a\nb")).toBe('2 lines: "a", "b"');
    const many = Array.from({ length: 40 }, (_, i) => `line number ${i}`).join("\n");
    expect(describeOutput(many)).toMatch(/^40 lines: .*and \d+ more$/);
    expect(quote('say "hi"\n')).toBe('"say \\"hi\\"\\n"');
  });
});
