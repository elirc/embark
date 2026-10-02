/**
 * hoist/pen geometry, with no drawing: shared by the pen helper (which renders the ops) and by
 * the host's canvas description (which replays recorded calls).
 *
 * Coordinates: origin at the centre of the stage, x to the right, y up, in pixels.
 * Heading: degrees clockwise from straight up. The pen starts at (0, 0) facing up, pen down,
 * black, 2 px wide. `turn(90)` turns right; negative degrees turn left.
 */
import { needNumber, needString } from "./env";

export interface Point {
  x: number;
  y: number;
}

export type PenOp =
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { type: "circle"; x: number; y: number; r: number; color: string; width: number }
  | { type: "fill"; points: Point[]; color: string };

export interface PenState {
  x: number;
  y: number;
  heading: number;
  down: boolean;
  color: string;
  width: number;
  visible: boolean;
  speed: number;
  /** Points of the path being drawn, for fill(). */
  path: Point[];
}

export const PEN_DEFAULTS = { color: "black", width: 2, speed: 6 } as const;

export function createPenState(): PenState {
  return {
    x: 0,
    y: 0,
    heading: 0,
    down: true,
    color: PEN_DEFAULTS.color,
    width: PEN_DEFAULTS.width,
    visible: true,
    speed: PEN_DEFAULTS.speed,
    path: [{ x: 0, y: 0 }],
  };
}

/** Round away floating-point noise (0.30000000000000004, 6e-15). */
export function tidy(n: number): number {
  const r = Math.round(n * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
}

function normalizeHeading(h: number): number {
  const r = tidy(((h % 360) + 360) % 360);
  return r === 360 ? 0 : r;
}

function moveTo(state: PenState, x: number, y: number, ops: PenOp[]): void {
  const nx = tidy(x);
  const ny = tidy(y);
  if (state.down) {
    ops.push({
      type: "line",
      x1: state.x,
      y1: state.y,
      x2: nx,
      y2: ny,
      color: state.color,
      width: state.width,
    });
    state.path.push({ x: nx, y: ny });
  } else {
    state.path = [{ x: nx, y: ny }];
  }
  state.x = nx;
  state.y = ny;
}

/** The pen functions that change state or draw. */
export const PEN_FUNCTIONS = [
  "move",
  "turn",
  "penUp",
  "penDown",
  "color",
  "width",
  "goto",
  "circle",
  "fill",
  "home",
  "hide",
  "show",
  "speed",
] as const;

/**
 * Apply one pen call to `state` and return the drawing ops it produced.
 * Throws a friendly TypeError/RangeError for bad arguments (the learner sees it).
 */
export function applyPenCall(state: PenState, fn: string, args: readonly unknown[]): PenOp[] {
  const ops: PenOp[] = [];
  switch (fn) {
    case "move": {
      const d = needNumber("move(distance)", "a number of pixels, like move(100)", args[0]);
      const rad = (state.heading * Math.PI) / 180;
      moveTo(state, state.x + Math.sin(rad) * d, state.y + Math.cos(rad) * d, ops);
      break;
    }
    case "turn": {
      const deg = needNumber("turn(degrees)", "a number of degrees, like turn(90)", args[0]);
      state.heading = normalizeHeading(state.heading + deg);
      break;
    }
    case "penUp":
      state.down = false;
      break;
    case "penDown":
      if (!state.down) state.path = [{ x: state.x, y: state.y }];
      state.down = true;
      break;
    case "color":
      state.color = needString(
        "color(name)",
        'a colour name in quotes, like color("blue")',
        args[0],
      ).trim();
      break;
    case "width": {
      const w = needNumber("width(pixels)", "a number of pixels, like width(4)", args[0]);
      if (w <= 0) throw new RangeError(`width(pixels) needs a number bigger than 0. It got ${w}.`);
      state.width = w;
      break;
    }
    case "goto": {
      const x = needNumber("goto(x, y)", "two numbers, like goto(50, -20)", args[0]);
      const y = needNumber("goto(x, y)", "two numbers, like goto(50, -20)", args[1]);
      moveTo(state, x, y, ops);
      break;
    }
    case "circle": {
      const r = needNumber("circle(radius)", "a radius in pixels, like circle(40)", args[0]);
      if (r <= 0) throw new RangeError(`circle(radius) needs a radius bigger than 0. It got ${r}.`);
      if (state.down)
        ops.push({
          type: "circle",
          x: state.x,
          y: state.y,
          r,
          color: state.color,
          width: state.width,
        });
      break;
    }
    case "fill": {
      const color =
        args[0] === undefined
          ? state.color
          : needString(
              "fill(color)",
              'a colour name in quotes, like fill("gold"), or nothing',
              args[0],
            ).trim();
      if (state.path.length >= 3)
        ops.push({ type: "fill", points: state.path.map((p) => ({ ...p })), color });
      state.path = [{ x: state.x, y: state.y }];
      break;
    }
    case "home":
      moveTo(state, 0, 0, ops);
      state.heading = 0;
      break;
    case "hide":
      state.visible = false;
      break;
    case "show":
      state.visible = true;
      break;
    case "speed": {
      const s = needNumber(
        "speed(n)",
        "a number from 0 (instant) to 10 (fastest animated)",
        args[0],
      );
      if (s < 0 || s > 10)
        throw new RangeError(`speed(n) needs a number from 0 to 10. It got ${s}.`);
      state.speed = s;
      break;
    }
    default:
      break;
  }
  return ops;
}

/** Replay recorded pen calls (plain argument values) into ops and the final state. */
export function simulatePen(calls: readonly { fn: string; args: readonly unknown[] }[]): {
  ops: PenOp[];
  state: PenState;
} {
  const state = createPenState();
  const ops: PenOp[] = [];
  for (const call of calls) {
    try {
      ops.push(...applyPenCall(state, call.fn, call.args));
    } catch {
      // A recorded call is always valid; ignore anything odd.
    }
  }
  return { ops, state };
}
