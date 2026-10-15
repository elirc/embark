/**
 * Milestone 12: stack text the learner's code holds (`err.stack`, logged or concatenated) and
 * `console.trace()` are mapped from blob URLs to the learner's file names, like the error card's
 * `RuntimeError.stack`; the host parses that mapped stack into frames for the full trace.
 */
import { describe, expect, it, vi } from "vitest";
import { installConsole, withTrace } from "@/lib/runner/sandbox/console";
import { ModuleTable } from "@/lib/runner/sandbox/stack";
import { traceFrames } from "@/lib/runner/format";
import type { SerializedValue } from "@/lib/runner/types";

function table() {
  const t = new ModuleTable();
  // main.js line 3 had 10 characters inserted at column 0 (a line-preserving edit).
  t.add("blob:null/aaa", { file: "main.js", edits: [[3, 0, 0, 10]] });
  t.add("blob:null/bbb", { file: "lib/cart.js", edits: [] });
  return t;
}

describe("ModuleTable.rewriteStackText", () => {
  it("replaces a blob URL frame with file:line:col and keeps the rest of the line", () => {
    expect(table().rewriteStackText("    at lineTotal (blob:null/bbb:2:15)")).toBe(
      "    at lineTotal (lib/cart.js:2:15)",
    );
  });

  it("maps nested frames, columns through edits, and anonymous and async frames", () => {
    const stack = [
      "TypeError: Cannot read properties of undefined (reading 'price')",
      "    at lineTotal (blob:null/bbb:2:15)",
      "    at Array.map (<anonymous>)",
      "    at orderTotal (blob:null/aaa:3:24)",
      "    at helperWrapper (blob:null/helper:1:1)",
      "    at async blob:null/aaa:15:23",
      "    at Executor.run (about:srcdoc:1:9999)",
    ].join("\n");
    expect(table().rewriteStackText(stack)).toBe(
      [
        "TypeError: Cannot read properties of undefined (reading 'price')",
        "    at lineTotal (lib/cart.js:2:15)",
        "    at orderTotal (main.js:3:14)",
        "    at async main.js:15:23",
      ].join("\n"),
    );
  });

  it("maps Gecko/WebKit frames too", () => {
    expect(table().rewriteStackText("lineTotal@blob:null/bbb:2:15\n@blob:null/aaa:9:1")).toBe(
      "lineTotal@lib/cart.js:2:15\n@main.js:9:1",
    );
  });

  it("leaves text without a learner module URL untouched", () => {
    const t = table();
    for (const text of [
      "hello",
      "    at someone (else.js:1:2)",
      "Error: boom\n    at f (about:srcdoc:1:2)",
      "see blob:null/unknown:1:1",
      "",
    ]) {
      expect(t.rewriteStackText(text)).toBe(text);
    }
    expect(new ModuleTable().rewriteStackText("at f (blob:null/aaa:1:1)")).toBe(
      "at f (blob:null/aaa:1:1)",
    );
  });

  it("keeps non-frame lines and rewrites module URLs inside them", () => {
    expect(
      table().rewriteStackText(
        "Caught: SyntaxError: The requested module 'blob:null/bbb' has no export\n    at blob:null/aaa:1:1\nthe end",
      ),
    ).toBe(
      "Caught: SyntaxError: The requested module 'lib/cart.js' has no export\n    at main.js:1:1\nthe end",
    );
  });
});

describe("ModuleTable.mapSerialized", () => {
  const t = table();
  it("maps strings at any depth and error stacks and messages", () => {
    const value: SerializedValue = {
      type: "array",
      id: 1,
      length: 2,
      items: [
        { type: "string", value: "Error: x\n    at f (blob:null/aaa:1:1)" },
        {
          type: "error",
          name: "TypeError",
          message: "in blob:null/bbb",
          stack:
            "TypeError: in blob:null/bbb\n    at g (blob:null/bbb:4:9)\n    at about:srcdoc:1:1",
        },
      ],
    };
    expect(t.mapSerialized(value)).toEqual({
      type: "array",
      id: 1,
      length: 2,
      items: [
        { type: "string", value: "Error: x\n    at f (main.js:1:1)" },
        {
          type: "error",
          name: "TypeError",
          message: "in lib/cart.js",
          stack: "TypeError: in lib/cart.js\n    at g (lib/cart.js:4:9)",
        },
      ],
    });
  });

  it("returns the same value when nothing needs mapping", () => {
    const plain: SerializedValue = { type: "string", value: "hi" };
    expect(t.mapSerialized(plain)).toBe(plain);
    const err: SerializedValue = { type: "error", name: "Error", message: "m" };
    expect(t.mapSerialized(err)).toBe(err);
  });
});

describe("console.trace", () => {
  it("prints learner frames of the call site below its arguments", () => {
    const t = table();
    const emit = vi.fn();
    const target = {} as Console;
    const stack =
      "Error\n    at trace (about:srcdoc:1:5)\n    at show (blob:null/bbb:7:3)\n    at blob:null/aaa:9:1";
    installConsole(target, emit, { captureTrace: () => t.traceLines(stack) });
    target.trace("here", 1);
    target.trace();
    target.trace({ a: 1 });
    expect(emit.mock.calls).toEqual([
      ["log", ["here", 1, "\n    at show (lib/cart.js:7:3)\n    at main.js:9:1"]],
      ["log", ["console.trace()\n    at show (lib/cart.js:7:3)\n    at main.js:9:1"]],
      ["log", [{ a: 1 }, "\n    at show (lib/cart.js:7:3)\n    at main.js:9:1"]],
    ]);
  });

  it("prints only its arguments without a capture, or when the capture fails or is empty", () => {
    const emit = vi.fn();
    const target = {} as Console;
    installConsole(target, emit, {
      captureTrace: () => {
        throw new Error("no stacks here");
      },
    });
    target.trace("x");
    const plain = {} as Console;
    installConsole(plain, emit);
    plain.trace();
    expect(emit.mock.calls).toEqual([
      ["log", ["x"]],
      ["log", ["console.trace()"]],
    ]);
    expect(withTrace(["a"], "")).toEqual(["a"]);
    expect(table().traceLines("Error\n    at about:srcdoc:1:1")).toBe("");
  });
});

describe("traceFrames (host side)", () => {
  it("parses a mapped RuntimeError.stack into frames, skipping the header", () => {
    expect(
      traceFrames(
        "TypeError: Cannot read properties of undefined (reading 'price')\n    at lineTotal (cart.js:2:15)\n    at orderTotal (main.js:6:14)\n    at main.js:15:23",
      ),
    ).toEqual([
      {
        text: "at lineTotal (cart.js:2:15)",
        fn: "lineTotal",
        file: "cart.js",
        line: 2,
        column: 15,
      },
      {
        text: "at orderTotal (main.js:6:14)",
        fn: "orderTotal",
        file: "main.js",
        line: 6,
        column: 14,
      },
      { text: "at main.js:15:23", file: "main.js", line: 15, column: 23 },
    ]);
  });

  it("has no frames for a stack without any, or no stack", () => {
    expect(traceFrames("SyntaxError: Unexpected token")).toEqual([]);
    expect(traceFrames(undefined)).toEqual([]);
    expect(traceFrames("Error: line one\nline two")).toEqual([]);
  });
});
