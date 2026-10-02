import { describe, expect, it } from "vitest";
import {
  indentUnit,
  initialOrderState,
  keyToAction,
  MAX_INDENT,
  orderReducer,
  orderSubmission,
  shuffledLines,
  type OrderAction,
  type OrderState,
} from "@/lib/workspace/order";

const base = (program: number[], extra: Partial<OrderState> = {}): OrderState => ({
  program,
  unused: [],
  indents: {},
  grabbed: null,
  grabbedFrom: null,
  ...extra,
});

const run = (state: OrderState, ...actions: OrderAction[]) => actions.reduce(orderReducer, state);

describe("order puzzle reducer", () => {
  it("shuffles deterministically and never starts solved", () => {
    expect(shuffledLines(5, "abc")).toEqual(shuffledLines(5, "abc"));
    expect(shuffledLines(5, "abc").sort()).toEqual([0, 1, 2, 3, 4]);
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const accepted = [shuffledLines(3, seed)];
      expect(shuffledLines(3, seed, accepted)).not.toEqual(accepted[0]);
    }
    expect(initialOrderState(4, "x").program).toHaveLength(4);
  });

  it("moves lines up and down within bounds", () => {
    expect(run(base([0, 1, 2]), { type: "move", line: 2, delta: -1 }).program).toEqual([0, 2, 1]);
    expect(run(base([0, 1, 2]), { type: "move", line: 0, delta: -1 }).program).toEqual([0, 1, 2]);
    expect(run(base([0, 1, 2]), { type: "move", line: 0, delta: 5 }).program).toEqual([1, 2, 0]);
    expect(run(base([0, 1, 2]), { type: "moveTo", line: 2, index: 0 }).program).toEqual([2, 0, 1]);
    const unchanged = base([0, 1]);
    expect(orderReducer(unchanged, { type: "move", line: 9, delta: 1 })).toBe(unchanged);
  });

  it("picks up, moves and drops with the keyboard model, and Escape puts a line back", () => {
    let s = base([0, 1, 2, 3]);
    s = orderReducer(s, keyToAction(s, 3, { key: " " }, { indentable: false })!);
    expect(s.grabbed).toBe(3);
    s = orderReducer(s, keyToAction(s, 3, { key: "ArrowUp" }, { indentable: false })!);
    s = orderReducer(s, keyToAction(s, 3, { key: "ArrowUp" }, { indentable: false })!);
    expect(s.program).toEqual([0, 3, 1, 2]);
    s = orderReducer(s, keyToAction(s, 3, { key: "Escape" }, { indentable: false })!);
    expect(s).toMatchObject({ program: [0, 1, 2, 3], grabbed: null });
    s = orderReducer(s, keyToAction(s, 1, { key: "Enter" }, { indentable: false })!);
    s = orderReducer(s, keyToAction(s, 1, { key: "ArrowDown" }, { indentable: false })!);
    s = orderReducer(s, keyToAction(s, 1, { key: "Enter" }, { indentable: false })!);
    expect(s).toMatchObject({ program: [0, 2, 1, 3], grabbed: null });
  });

  it("only moves with plain arrows while picked up; Alt moves straight away", () => {
    const s = base([0, 1]);
    expect(keyToAction(s, 1, { key: "ArrowUp" }, { indentable: false })).toBeNull();
    expect(keyToAction(s, 1, { key: "ArrowUp", altKey: true }, { indentable: false })).toEqual({
      type: "move",
      line: 1,
      delta: -1,
    });
    expect(keyToAction(s, 1, { key: "x" }, { indentable: false })).toBeNull();
    expect(keyToAction(s, 1, { key: "Escape" }, { indentable: false })).toBeNull();
  });

  it("indents with Tab while picked up (and Alt+arrows), clamped to 0..MAX_INDENT", () => {
    let s = run(base([0, 1]), { type: "grab", line: 1 });
    expect(keyToAction(s, 1, { key: "Tab" }, { indentable: false })).toBeNull();
    s = orderReducer(s, keyToAction(s, 1, { key: "Tab" }, { indentable: true })!);
    expect(s.indents[1]).toBe(1);
    s = orderReducer(s, keyToAction(s, 1, { key: "Tab", shiftKey: true }, { indentable: true })!);
    s = orderReducer(s, keyToAction(s, 1, { key: "Tab", shiftKey: true }, { indentable: true })!);
    expect(s.indents[1]).toBe(0);
    const free = base([0]);
    expect(keyToAction(free, 0, { key: "Tab" }, { indentable: true })).toBeNull();
    expect(keyToAction(free, 0, { key: "ArrowRight", altKey: true }, { indentable: true })).toEqual(
      {
        type: "indent",
        line: 0,
        delta: 1,
      },
    );
    let deep = free;
    for (let i = 0; i < 10; i++) deep = orderReducer(deep, { type: "indent", line: 0, delta: 1 });
    expect(deep.indents[0]).toBe(MAX_INDENT);
  });

  it("sets distractors aside and puts them back", () => {
    let s = run(base([0, 1, 2], { grabbed: 1, grabbedFrom: { list: "program", index: 1 } }), {
      type: "remove",
      line: 1,
    });
    expect(s).toMatchObject({ program: [0, 2], unused: [1], grabbed: null });
    s = orderReducer(s, { type: "move", line: 1, delta: 0 });
    s = orderReducer(s, { type: "moveTo", line: 1, index: 0 });
    expect(s).toMatchObject({ program: [1, 0, 2], unused: [] });
    s = run(s, { type: "remove", line: 2 }, { type: "add", line: 2 });
    expect(s.program).toEqual([1, 0, 2]);
    expect(orderReducer(s, { type: "add", line: 0 })).toBe(s);
    expect(orderReducer(s, { type: "remove", line: 9 })).toBe(s);
  });

  it("sets a whole arrangement (show solution) and builds the submission", () => {
    const s = run(base([3, 2, 1, 0]), { type: "set", program: [0, 1, 2], indents: { 2: 1 } });
    expect(s).toMatchObject({ program: [0, 1, 2], unused: [3], indents: { 2: 1 } });
    expect(orderSubmission(s, 2)).toEqual({ kind: "order", order: [0, 1, 2], indents: [0, 0, 2] });
  });

  it("finds the indentation unit of the lines", () => {
    expect(indentUnit(["a", "  b", "    c"])).toBe(2);
    expect(indentUnit(["a", "    b"])).toBe(4);
    expect(indentUnit(["a", "b"])).toBe(2);
  });
});
