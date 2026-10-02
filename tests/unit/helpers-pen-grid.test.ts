import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyPenCall, createPenState, simulatePen, tidy } from "@/lib/helpers/pen-model";
import { createPen, PenLayer } from "@/lib/helpers/pen";
import { applyGridCall, createGridState, gridLayout, simulateGrid } from "@/lib/helpers/grid-model";
import { createGrid, GridLayer } from "@/lib/helpers/grid";
import { getStage, resetStage, Stage } from "@/lib/helpers/stage";
import { setHelperEnv } from "@/lib/helpers/env";
import {
  getHelper,
  helperModuleSource,
  isHelperName,
  replayDrawings,
  resetHelpers,
} from "@/lib/helpers";
import { HELPER_EXPORTS, HELPER_NAMES } from "@/lib/helpers/exports";
import { setRecordSink } from "@/lib/helpers/record";
import { fakeContext, recordCalls, stubCanvas } from "./helpers-fakes";

beforeEach(() => {
  resetHelpers();
  setHelperEnv({});
});

afterEach(() => {
  setRecordSink(null);
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("pen geometry", () => {
  it("starts centred facing up and moves turtle-style", () => {
    const s = createPenState();
    expect([s.x, s.y, s.heading, s.down]).toEqual([0, 0, 0, true]);
    expect(applyPenCall(s, "move", [100])).toEqual([
      { type: "line", x1: 0, y1: 0, x2: 0, y2: 100, color: "black", width: 2 },
    ]);
    applyPenCall(s, "turn", [90]);
    applyPenCall(s, "move", [50]);
    expect([s.x, s.y]).toEqual([50, 100]);
    applyPenCall(s, "turn", [-180]);
    expect(s.heading).toBe(270);
    applyPenCall(s, "turn", [450]);
    expect(s.heading).toBe(0);
    applyPenCall(s, "turn", [360]);
    expect(s.heading).toBe(0);
    applyPenCall(s, "penUp", []);
    expect(applyPenCall(s, "goto", [-20, 30])).toEqual([]);
    expect([s.x, s.y]).toEqual([-20, 30]);
    applyPenCall(s, "penDown", []);
    applyPenCall(s, "penDown", []);
    applyPenCall(s, "color", [" red "]);
    applyPenCall(s, "width", [5]);
    expect(applyPenCall(s, "circle", [10])).toEqual([
      { type: "circle", x: -20, y: 30, r: 10, color: "red", width: 5 },
    ]);
    expect(applyPenCall(s, "home", [])).toEqual([
      { type: "line", x1: -20, y1: 30, x2: 0, y2: 0, color: "red", width: 5 },
    ]);
    applyPenCall(s, "speed", [0]);
    applyPenCall(s, "hide", []);
    applyPenCall(s, "show", []);
    applyPenCall(s, "unknown", []);
    expect(s).toMatchObject({ speed: 0, visible: true, heading: 0 });
    applyPenCall(s, "penUp", []);
    expect(applyPenCall(s, "circle", [5])).toEqual([]);
  });

  it("fills the current path once it has three points", () => {
    const s = createPenState();
    expect(applyPenCall(s, "fill", [])).toEqual([]);
    for (let i = 0; i < 3; i++) {
      applyPenCall(s, "move", [10]);
      applyPenCall(s, "turn", [120]);
    }
    const [fill] = applyPenCall(s, "fill", ["gold"]);
    expect(fill).toMatchObject({ type: "fill", color: "gold" });
    expect((fill as { points: unknown[] }).points).toHaveLength(4);
    expect(s.path).toEqual([{ x: 0, y: 0 }]);
  });

  it("rejects bad arguments with friendly messages", () => {
    const s = createPenState();
    expect(() => applyPenCall(s, "move", ["50"])).toThrow(
      'move(distance) needs a number of pixels, like move(100). It got the text "50".',
    );
    expect(() => applyPenCall(s, "turn", [NaN])).toThrow("NaN (not a number)");
    expect(() => applyPenCall(s, "goto", [1])).toThrow("It got nothing (undefined).");
    expect(() => applyPenCall(s, "color", [""])).toThrow(TypeError);
    expect(() => applyPenCall(s, "color", [null])).toThrow("It got null.");
    expect(() => applyPenCall(s, "color", [[1]])).toThrow("It got an array.");
    expect(() => applyPenCall(s, "fill", [true])).toThrow("It got a boolean.");
    expect(() => applyPenCall(s, "width", [0])).toThrow(RangeError);
    expect(() => applyPenCall(s, "circle", [-1])).toThrow(RangeError);
    expect(() => applyPenCall(s, "speed", [11])).toThrow(RangeError);
    expect(() => applyPenCall(s, "move", ["a very long piece of text indeed"])).toThrow(
      '"a very long piece of…"',
    );
  });

  it("tidies floating-point noise and replays recorded calls", () => {
    expect(tidy(0.1 + 0.2)).toBe(0.3);
    expect(Object.is(tidy(-1e-12), 0)).toBe(true);
    const { ops, state } = simulatePen([
      { fn: "move", args: [10] },
      { fn: "move", args: ["bad"] },
      { fn: "turn", args: [90] },
      { fn: "move", args: [10] },
    ]);
    expect(ops).toHaveLength(2);
    expect([state.x, state.y]).toEqual([10, 10]);
  });
});

describe("hoist/pen", () => {
  it("records every call and works without a stage (console mode)", () => {
    const calls = recordCalls();
    const pen = createPen();
    pen.move(100);
    pen.turn(90);
    pen.fill();
    pen.fill("red");
    expect(pen.position()).toEqual({ x: 0, y: 100 });
    expect(pen.heading()).toBe(90);
    pen.replay();
    expect(() => pen.move("x" as unknown as number)).toThrow(TypeError);
    expect(calls).toEqual([
      ["hoist/pen", "move", 100],
      ["hoist/pen", "turn", 90],
      ["hoist/pen", "fill"],
      ["hoist/pen", "fill", "red"],
      ["hoist/pen", "position"],
      ["hoist/pen", "heading"],
      ["hoist/pen", "replay"],
    ]);
  });

  it("draws on the stage, instantly when animation is off", () => {
    const fake = stubCanvas();
    setHelperEnv({ mode: "canvas", document, animate: false });
    const pen = createPen();
    pen.color("blue");
    pen.goto(50, 0);
    pen.circle(5);
    for (const fn of ["penUp", "penDown", "hide", "show", "home"] as const) pen[fn]();
    pen.width(3);
    pen.speed(5);
    expect(document.querySelector("canvas#hoist-stage")).not.toBeNull();
    const lines = fake.calls.filter((c) => c[0] === "lineTo");
    expect(lines.length).toBeGreaterThan(0);
    expect(fake.names()).toContain("arc");
    expect(fake.calls).toContainEqual(["=strokeStyle", "blue"]);
  });

  it("animates progressively and can replay", () => {
    let now = 0;
    const frames: ((t: number) => void)[] = [];
    setHelperEnv({
      mode: "canvas",
      document,
      animate: true,
      animationSpeed: 1,
      now: () => now,
      requestFrame: (cb) => frames.push(cb),
    });
    const state = createPenState();
    const layer = new PenLayer(state);
    const ops = [
      ...applyPenCall(state, "move", [36]),
      ...applyPenCall(state, "turn", [90]),
      ...applyPenCall(state, "move", [36]),
    ];
    applyPenCall(state, "fill", []);
    layer.add(ops, now);
    // 36 px at 0.06 * 6 px/ms = 100 ms per line.
    const { ctx, calls } = fakeContext();
    now = 50;
    expect(layer.draw(ctx, 200, 200, now)).toBe(true);
    expect(calls.filter((c) => c[0] === "lineTo")[0]).toEqual(["lineTo", 100, 82]);
    now = 500;
    calls.length = 0;
    expect(layer.draw(ctx, 200, 200, now)).toBe(false);
    expect(calls.filter((c) => c[0] === "stroke")).toHaveLength(2);
    layer.replay(now);
    calls.length = 0;
    expect(layer.draw(ctx, 200, 200, now + 10)).toBe(true);
    // New drawing after the old one finished starts from the current progress.
    layer.add(applyPenCall(state, "move", [10]), now + 1000);
    expect(layer.entries.at(-1)!.start).toBe(0);
    state.visible = false;
    layer.draw(ctx, 200, 200, now + 5000);
  });

  it("speeds up very long drawings to fit in three seconds", () => {
    setHelperEnv({ animate: true, requestFrame: () => 0, now: () => 0 });
    const state = createPenState();
    const layer = new PenLayer(state);
    layer.add(applyPenCall(state, "move", [3600]), 0); // 10 s at normal speed
    const { ctx } = fakeContext();
    expect(layer.draw(ctx, 100, 100, 2999)).toBe(true);
    expect(layer.draw(ctx, 100, 100, 3001)).toBe(false);
  });
});

describe("grid model", () => {
  it("sets, gets, clears and resizes cells", () => {
    const g = createGridState();
    expect([g.cols, g.rows]).toEqual([10, 10]);
    applyGridCall(g, "setCell", [9, 9, " red "]);
    expect(applyGridCall(g, "getCell", [9, 9])).toBe("red");
    expect(applyGridCall(g, "getCell", [0, 0])).toBeNull();
    expect(applyGridCall(g, "size", [4])).toEqual({ columns: 4, rows: 4 });
    expect(g.cells.size).toBe(0);
    expect(applyGridCall(g, "size", [3, 2])).toEqual({ columns: 3, rows: 2 });
    applyGridCall(g, "setCell", [2, 1, "blue"]);
    applyGridCall(g, "clear", []);
    expect(g.cells.size).toBe(0);
    expect(applyGridCall(g, "nope", [])).toBeUndefined();
    expect(
      simulateGrid([
        { fn: "setCell", args: [0, 0, "red"] },
        { fn: "setCell", args: [99, 0, "red"] },
      ]).cells.size,
    ).toBe(1);
  });

  it("explains bad coordinates, sizes and colours", () => {
    const g = createGridState();
    expect(() => applyGridCall(g, "setCell", [10, 0, "red"])).toThrow(
      "setCell(x, y, color): (10, 0) is outside the grid. Columns go from 0 to 9 and rows from 0 to 9.",
    );
    expect(() => applyGridCall(g, "setCell", [1.5, 0, "red"])).toThrow(/whole numbers/);
    expect(() => applyGridCall(g, "setCell", [1, 0])).toThrow(/needs a colour in quotes/);
    expect(() => applyGridCall(g, "getCell", ["1", 0])).toThrow(TypeError);
    expect(() => applyGridCall(g, "size", [0, 5])).toThrow(RangeError);
    expect(() => applyGridCall(g, "size", [101])).toThrow(/from 1 to 100/);
  });

  it("fits the grid in the stage", () => {
    expect(gridLayout({ cols: 10, rows: 5, cells: new Map() }, 420, 300)).toEqual({
      size: 40,
      left: 10,
      top: 50,
    });
  });
});

describe("hoist/grid", () => {
  it("records calls and renders cells with borders", () => {
    const fake = stubCanvas();
    setHelperEnv({ mode: "canvas", document });
    const calls = recordCalls();
    const grid = createGrid();
    expect(grid.size(2, 2)).toEqual({ columns: 2, rows: 2 });
    grid.size(3);
    grid.setCell(0, 0, "red");
    expect(grid.getCell(0, 0)).toBe("red");
    grid.clear();
    grid.setCell(1, 1, "green");
    expect(calls.map((c) => c[1])).toEqual([
      "size",
      "size",
      "setCell",
      "getCell",
      "clear",
      "setCell",
    ]);
    expect(fake.calls).toContainEqual(["=fillStyle", "green"]);
    expect(fake.names()).toContain("stroke");
    const layer = new GridLayer({ cols: 1, rows: 1, cells: new Map([["0,0", "red"]]) });
    const own = fakeContext();
    layer.draw(own.ctx, 50, 50);
    expect(own.calls).toContainEqual(["fillRect", 10, 10, 30, 30]);
  });
});

describe("stage and helper registry", () => {
  it("creates a stage in the page, renders layers in z order and re-renders on demand", () => {
    stubCanvas();
    setHelperEnv({ mode: "dom", document });
    const stage = getStage()!;
    expect(stage).toBeInstanceOf(Stage);
    expect(getStage()).toBe(stage);
    expect(stage.width).toBeGreaterThan(0);
    expect(stage.height).toBeGreaterThan(0);
    const order: number[] = [];
    let again = true;
    const frames: (() => void)[] = [];
    setHelperEnv({ mode: "dom", document, requestFrame: (cb) => frames.push(() => cb(0)) });
    stage.add({ z: 2, draw: () => void order.push(2) });
    const low = {
      z: 0,
      draw: () => {
        order.push(0);
        const result = again;
        again = false;
        return result;
      },
    };
    stage.add(low);
    expect(frames).toHaveLength(1);
    frames.shift()!();
    expect(order).toEqual([0, 2]);
    expect(frames).toHaveLength(1);
    frames.shift()!();
    stage.remove(low);
    frames.shift()!();
    expect(order).toEqual([0, 2, 0, 2, 2]);
    resetStage();
    setHelperEnv({ mode: "console", document: null });
    expect(getStage()).toBeNull();
  });

  it("skips rendering without a 2D context and uses the provided stage canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    document.body.innerHTML = '<canvas id="hoist-stage"></canvas><div id="hoist-overlay"></div>';
    setHelperEnv({ mode: "canvas", document });
    const stage = getStage()!;
    expect(stage.overlay).toBe(document.getElementById("hoist-overlay"));
    expect(() => stage.render()).not.toThrow();
  });

  it("creates each helper once and builds its wrapper module", () => {
    expect(isHelperName("hoist/pen")).toBe(true);
    expect(isHelperName("hoist/x")).toBe(false);
    for (const name of HELPER_NAMES) {
      const helper = getHelper(name);
      expect(getHelper(name)).toBe(helper);
      expect(Object.keys(helper).sort()).toEqual([...HELPER_EXPORTS[name]].sort());
    }
    expect(() => getHelper("hoist/x")).toThrow('There is no helper called "hoist/x".');
    const source = helperModuleSource("hoist/grid", "__get");
    expect(source.split("\n")).toEqual([
      'const h = __get("hoist/grid");',
      "export const size = h.size;",
      "export const setCell = h.setCell;",
      "export const getCell = h.getCell;",
      "export const clear = h.clear;",
      "export default h;",
    ]);
  });

  it("replays the pen drawing without recording a learner call", () => {
    const calls = recordCalls();
    replayDrawings();
    const pen = getHelper("hoist/pen") as unknown as { move(n: number): void };
    pen.move(5);
    replayDrawings();
    expect(calls).toEqual([["hoist/pen", "move", 5]]);
  });
});

describe("stage scale", () => {
  it("shrinks small stages so 400 x 400 stage pixels always fit", async () => {
    const { stageScale, STAGE_MIN } = await import("@/lib/helpers/stage");
    expect(STAGE_MIN).toBe(400);
    expect(stageScale(800, 600)).toBe(1);
    expect(stageScale(360, 640)).toBe(0.9);
    expect(stageScale(200, 1000)).toBe(0.5);
  });
});
