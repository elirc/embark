/**
 * Visualizer panels rendered from real recordings (tests/fixtures/tracer/run-traced.ts):
 * variables by scope with changed values marked, the call stack, console so far, the memory
 * view's boxes and arrows, and the event-loop view.
 */
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { runCode } from "../fixtures/tracer/run-traced";
import { CallStackPanel } from "@/components/visualizer/CallStackPanel";
import { TraceConsolePanel } from "@/components/visualizer/ConsolePanel";
import { EventLoopView } from "@/components/visualizer/EventLoopView";
import { MemoryView } from "@/components/visualizer/MemoryView";
import { VariablesPanel, scopeTitle } from "@/components/visualizer/VariablesPanel";
import {
  boxTitle,
  describeMemory,
  layoutMemory,
  MEMORY,
} from "@/components/visualizer/memory-layout";
import { traceExample } from "@/lib/tracer/examples";
import { heapObjectAt, indexRecording, type HeapLookup } from "@/lib/tracer/replay";
import type { HeapObject, TraceRecording, TraceStep } from "@/lib/tracer/types";
import type { ConsoleEntry } from "@/lib/runner/types";

async function recordExample(id: Parameters<typeof traceExample>[0]) {
  const out = await runCode(traceExample(id).files["main.js"]!, { trace: true });
  const rec = out.recording!;
  const index = indexRecording(rec);
  const lookupAt =
    (step: TraceStep): HeapLookup =>
    (id) =>
      heapObjectAt(index, id, step.step);
  return { out, rec, index, lookupAt };
}

const entries = (lines: string[]): ConsoleEntry[] =>
  lines.map((value) => ({ level: "log", args: [{ type: "string", value }] }));

describe("VariablesPanel", () => {
  it("groups variables by scope, innermost first, and marks changes", async () => {
    const { rec, lookupAt } = await recordExample("loop");
    const step = rec.steps.find((s) => s.line === 4 && s.scopes.length === 2 && s.step > 4)!;
    render(<VariablesPanel step={step} lookup={lookupAt(step)} reducedMotion={false} />);
    const scopes = screen.getAllByTestId("trace-scope");
    expect(scopes.map((s) => s.getAttribute("data-scope-kind"))).toEqual(["block", "global"]);
    expect(within(scopes[0]!).getByText("Block: for...of loop")).toBeInTheDocument();
    expect(within(scopes[1]!).getByText("Global (main.js)")).toBeInTheDocument();
    const sum = screen
      .getAllByTestId("trace-var")
      .find((v) => v.getAttribute("data-name") === "sum")!;
    expect(sum).toHaveAttribute("data-changed", "true");
    expect(sum.className).toContain("hoist-trace-flash");
    expect(within(sum).getByTestId("trace-var-value")).toHaveTextContent("1 (changed)");
    const numbers = screen
      .getAllByTestId("trace-var")
      .find((v) => v.getAttribute("data-name") === "numbers")!;
    expect(numbers).not.toHaveAttribute("data-changed");
    expect(numbers).toHaveTextContent("[1, 2, 3, 4, 5]");
  });

  it("does not flash under reduced motion, and handles empty states", async () => {
    const { rec, lookupAt } = await recordExample("loop");
    const step = rec.steps[1]!;
    const { unmount } = render(
      <VariablesPanel step={step} lookup={lookupAt(step)} reducedMotion />,
    );
    const changed = screen.getAllByTestId("trace-var").find((v) => v.dataset.changed);
    expect(changed?.className).not.toContain("hoist-trace-flash");
    unmount();
    render(<VariablesPanel step={undefined} lookup={() => undefined} reducedMotion={false} />);
    expect(screen.getByText("No variables yet.")).toBeInTheDocument();
  });

  it("names scopes", () => {
    expect(scopeTitle({ kind: "function", name: "add", vars: [] })).toBe("Function add");
    expect(scopeTitle({ kind: "block", name: "block", vars: [] })).toBe("Block");
    expect(scopeTitle({ kind: "block", name: "catch", vars: [] })).toBe("Block: catch");
    expect(scopeTitle({ kind: "global", vars: [] })).toBe("Global (module)");
  });
});

describe("CallStackPanel", () => {
  it("stacks frames with the running one on top", async () => {
    const { rec } = await recordExample("recursion");
    const deepest = rec.steps.reduce((a, s) => (s.callStack.length > a.callStack.length ? s : a));
    render(<CallStackPanel step={deepest} />);
    const frames = screen.getAllByTestId("call-frame");
    expect(frames).toHaveLength(6);
    expect(frames[0]).toHaveTextContent("factorial()");
    expect(frames[0]).toHaveTextContent("running on line 1, called from line 5");
    expect(frames[5]).toHaveTextContent("main.js (top level)");
    expect(frames[5]).toHaveTextContent("waiting on line 8");
  });

  it("says when the stack is empty or very deep", () => {
    const { unmount } = render(<CallStackPanel step={undefined} />);
    expect(screen.getByText(/Empty: nothing is running/)).toBeInTheDocument();
    unmount();
    const step: TraceStep = {
      step: 0,
      line: 1,
      file: "main.js",
      event: "statement",
      scopes: [],
      console: 0,
      omittedFrames: 12,
      callStack: [{ id: 1, fn: "deep", kind: "function", file: "main.js", line: 1 }],
    };
    render(<CallStackPanel step={step} />);
    expect(screen.getByText(/and 12 more frames below/)).toBeInTheDocument();
  });
});

describe("TraceConsolePanel", () => {
  it("shows only what was printed before the step, and the error at the error step", () => {
    const base: TraceStep = {
      step: 0,
      line: 1,
      file: "main.js",
      event: "statement",
      scopes: [],
      callStack: [],
      console: 0,
    };
    const lines = entries(["one", "two", "three"]);
    lines[2]!.level = "warn";
    const { rerender } = render(<TraceConsolePanel entries={lines} step={base} />);
    expect(screen.getByText("Nothing printed yet.")).toBeInTheDocument();
    rerender(<TraceConsolePanel entries={lines} step={{ ...base, console: 2 }} />);
    expect(screen.getAllByTestId("trace-console-line").map((l) => l.textContent)).toEqual([
      "one",
      "two",
    ]);
    rerender(
      <TraceConsolePanel
        entries={lines}
        step={{ ...base, console: 3, event: "throw", error: { name: "TypeError", message: "bad" } }}
      />,
    );
    expect(screen.getAllByTestId("trace-console-line")[2]!.className).toContain("text-accent-text");
    expect(screen.getByTestId("trace-error")).toHaveTextContent("TypeError: bad");
  });
});

describe("memory view", () => {
  it("draws two arrows to the shared array and one to the copy", async () => {
    const { rec, lookupAt } = await recordExample("shared-reference");
    const step = rec.steps.find((s) => s.line === 7)!; // after the push
    render(<MemoryView step={step} lookup={lookupAt(step)} reducedMotion={false} />);
    const arrows = screen.getAllByTestId("memory-arrow");
    expect(arrows.map((a) => [a.getAttribute("data-from"), a.getAttribute("data-to")])).toEqual([
      ["scores", "1"],
      ["sameScores", "1"],
      ["copy", "2"],
    ]);
    const boxes = screen.getAllByTestId("memory-box");
    expect(boxes.map((b) => b.getAttribute("data-heap-id"))).toEqual(["1", "2"]);
    // The shared array changed at this step (push), so it pulses; the copy did not.
    expect(boxes[0]).toHaveAttribute("data-mutated", "true");
    expect(boxes[0]!.getAttribute("class")).toBe("hoist-trace-pulse");
    expect(boxes[1]).not.toHaveAttribute("data-mutated");
    expect(screen.getByRole("img")).toHaveAccessibleName(
      /scores points to array \(4\) #1: \[10, 20, 30, 40\]\. sameScores points to the same array as scores\./,
    );
  });

  it("explains when nothing is on the heap", async () => {
    const { rec, lookupAt } = await recordExample("recursion");
    const step = rec.steps[0]!;
    render(<MemoryView step={step} lookup={lookupAt(step)} reducedMotion={false} hideHeading />);
    expect(screen.getByText(/No variable holds an object or array/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Memory" })).toHaveClass("sr-only");
  });

  it("lays out nested objects in columns, deterministically", () => {
    const objects: Record<number, Partial<HeapObject>> = {
      1: {
        type: "object",
        className: "Team",
        entries: [
          { key: "name", value: { type: "string", value: "Owls" } },
          { key: "members", value: { type: "ref", id: 2 } },
          { key: "lead", value: { type: "ref", id: 3 } },
          { key: "greet", value: { type: "ref", id: 9 } },
        ],
      },
      2: { type: "array", size: 12, items: [{ type: "ref", id: 3 }], truncated: true },
      3: { type: "object", entries: [{ key: "self", value: { type: "ref", id: 1 } }] },
      4: { type: "set", size: 0, items: [] },
      5: { type: "map", size: 1, entries: [{ key: '"a"', value: { type: "number", value: 1 } }] },
      9: { type: "function", name: "greet" },
    };
    const lookup: HeapLookup = (id) =>
      objects[id]
        ? ({ id, mutatedAtStep: 0, createdAtStep: 0, ...objects[id] } as HeapObject)
        : undefined;
    const vars = [
      { scope: "g", name: "team", value: { type: "ref" as const, id: 1 } },
      { scope: "g", name: "empty", value: { type: "ref" as const, id: 4 } },
      { scope: "g", name: "map", value: { type: "ref" as const, id: 5 } },
      { scope: "g", name: "count", value: { type: "number" as const, value: 3 } },
      { scope: "g", name: "fn", value: { type: "ref" as const, id: 9 } },
    ];
    const layout = layoutMemory(vars, lookup, 0);
    expect(layout.vars.map((v) => v.name)).toEqual(["team", "empty", "map"]);
    expect(layout.boxes.map((b) => [b.id, b.column])).toEqual([
      [1, 0],
      [4, 0],
      [5, 0],
      [2, 1],
      [3, 1],
    ]);
    const team = layout.boxes[0]!;
    expect(team.title).toBe("Team");
    expect(team.rows.map((r) => [r.label, r.text, r.target])).toEqual([
      ["name", '"Owls"', undefined],
      ["members", "", 2],
      ["lead", "", 3],
      ["greet", "ƒ greet()", undefined],
    ]);
    expect(layout.boxes[1]!.rows[0]!.text).toBe("(empty)");
    expect(layout.boxes[3]!.rows.at(-1)).toMatchObject({ label: "…", text: "11 more" });
    // A back reference (self -> Team) enters the target box from its right side.
    const back = layout.arrows.find((a) => a.from === "#3")!;
    expect(back.to).toBe(1);
    expect(back.path.endsWith(`${team.x + team.width} ${team.y + MEMORY.headerHeight / 2}`)).toBe(
      true,
    );
    expect(layout.width).toBeGreaterThan(MEMORY.varWidth + 2 * MEMORY.boxWidth);
    expect(layoutMemory(vars, lookup, 0)).toEqual(layout);
    expect(boxTitle({ ...lookup(4)! })).toBe("Set (0)");
    expect(boxTitle({ ...lookup(5)! })).toBe("Map (1)");
    expect(describeMemory(layout, lookup)).toContain("In array (12) #2, 0 points to object #3.");
  });

  it("caps the number of boxes", () => {
    const lookup: HeapLookup = (id) =>
      id <= 40
        ? ({
            id,
            type: "array",
            size: 1,
            items: id < 40 ? [{ type: "ref", id: id + 1 }] : [],
            mutatedAtStep: 0,
            createdAtStep: 0,
          } as HeapObject)
        : undefined;
    const layout = layoutMemory(
      [{ scope: "g", name: "chain", value: { type: "ref", id: 1 } }],
      lookup,
      0,
    );
    expect(layout.boxes).toHaveLength(MEMORY.maxBoxes);
    expect(layout.hidden).toBe(1);
    expect(describeMemory(layout, lookup).at(-1)).toBe("1 more objects are not drawn.");
  });
});

describe("EventLoopView", () => {
  it("shows the three columns and the explained log", async () => {
    const { rec, index } = await recordExample("event-loop");
    const idle = rec.steps.find((s) => s.event === "idle")!;
    render(<EventLoopView index={index} step={idle} />);
    expect(screen.getByTestId("loop-running")).toHaveTextContent("The call stack is empty.");
    expect(within(screen.getByTestId("loop-callstack")).getByText("Empty")).toBeInTheDocument();
    const micro = screen.getByTestId("loop-microtasks");
    expect(
      within(micro)
        .getAllByTestId("loop-microtask")
        .map((t) => t.dataset.kind),
    ).toEqual(["then", "microtask"]);
    expect(within(micro).getByTestId("loop-waiting")).toHaveTextContent("waiting for its promise");
    expect(within(screen.getByTestId("loop-tasks")).getByTestId("loop-task")).toHaveTextContent(
      "setTimeout callback",
    );
    const log = screen.getAllByTestId("loop-log-entry");
    expect(log.at(-1)).toHaveTextContent(/runs the next microtask/);
    expect(log.length).toBeLessThanOrEqual(8);
  });

  it("shows the running callback and its frame", async () => {
    const { rec, index } = await recordExample("event-loop");
    const inTimeout = rec.steps.find((s) => s.line === 4)!;
    render(<EventLoopView index={index} step={inTimeout} />);
    expect(screen.getByTestId("loop-running")).toHaveTextContent("Running: setTimeout callback");
    expect(screen.getByTestId("loop-frame")).toHaveTextContent("setTimeout callback()");
  });

  it("starts with an empty log", () => {
    const empty: TraceRecording = {
      version: 1,
      steps: [],
      heap: [],
      tasks: [],
      loop: [],
      capped: false,
      maxSteps: 2000,
      complete: true,
    };
    render(<EventLoopView index={indexRecording(empty)} step={undefined} />);
    expect(screen.getByText("Nothing yet.")).toBeInTheDocument();
  });
});
