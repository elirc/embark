/**
 * hoist/pen: a turtle-style drawing pen on the canvas stage (SPEC 4).
 * Geometry lives in `pen-model.ts`; this file records calls and animates the drawing.
 *
 * Animation: each line or circle takes length / (0.06 px/ms x speed x animationSpeed) to draw;
 * when a drawing would take longer than 3 seconds, playback speeds up so it never does.
 * `speed(0)`, `animate: false` and checks draw instantly. `replay()` draws it again.
 */
import { helperEnv } from "./env";
import { applyPenCall, createPenState, tidy, type PenOp, type PenState } from "./pen-model";
import { recorder } from "./record";
import { getStage, type Layer } from "./stage";

const MAX_ANIMATION_MS = 3_000;
export const REPLAY_QUIETLY = Symbol("hoist.pen.replayQuietly");
const PX_PER_MS_PER_SPEED = 0.06;

interface Entry {
  op: PenOp;
  start: number;
  duration: number;
}

export interface PenApi {
  move(distance: number): void;
  turn(degrees: number): void;
  penUp(): void;
  penDown(): void;
  color(name: string): void;
  width(pixels: number): void;
  goto(x: number, y: number): void;
  circle(radius: number): void;
  fill(color?: string): void;
  home(): void;
  hide(): void;
  show(): void;
  speed(n: number): void;
  position(): { x: number; y: number };
  heading(): number;
  replay(): void;
}

function opLength(op: PenOp): number {
  if (op.type === "line") return Math.hypot(op.x2 - op.x1, op.y2 - op.y1);
  if (op.type === "circle") return 2 * Math.PI * op.r;
  return 0;
}

export class PenLayer implements Layer {
  readonly z = 2;
  entries: Entry[] = [];
  private t0 = 0;
  private total = 0;

  constructor(private readonly state: PenState) {}

  private progress(now: number): number {
    const scale = Math.max(1, this.total / MAX_ANIMATION_MS);
    return (now - this.t0) * scale;
  }

  add(ops: PenOp[], now: number): void {
    const env = helperEnv();
    const pxPerMs = PX_PER_MS_PER_SPEED * this.state.speed * env.animationSpeed;
    for (const op of ops) {
      const animated = env.animate && env.requestFrame && this.state.speed > 0;
      const duration = animated && op.type !== "fill" ? opLength(op) / pxPerMs : 0;
      if (this.entries.length === 0 || this.progress(now) >= this.total) {
        this.t0 = now;
        this.total = 0;
        for (const e of this.entries) e.start = e.duration = 0;
      }
      this.entries.push({ op, start: this.total, duration });
      this.total += duration;
    }
  }

  replay(now: number): void {
    const env = helperEnv();
    const pxPerMs = PX_PER_MS_PER_SPEED * Math.max(this.state.speed, 1) * env.animationSpeed;
    this.t0 = now;
    this.total = 0;
    for (const e of this.entries) {
      e.start = this.total;
      e.duration = env.animate && e.op.type !== "fill" ? opLength(e.op) / pxPerMs : 0;
      this.total += e.duration;
    }
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): boolean {
    const cx = w / 2;
    const cy = h / 2;
    const X = (x: number) => cx + x;
    const Y = (y: number) => cy - y;
    const p = this.progress(now);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const { op, start, duration } of this.entries) {
      if (op.type !== "fill" || p < start + duration) continue;
      ctx.beginPath();
      op.points.forEach((pt, i) =>
        i === 0 ? ctx.moveTo(X(pt.x), Y(pt.y)) : ctx.lineTo(X(pt.x), Y(pt.y)),
      );
      ctx.closePath();
      ctx.fillStyle = op.color;
      ctx.fill();
    }

    let tip: { x: number; y: number; heading: number } | null = null;
    for (const { op, start, duration } of this.entries) {
      if (p <= start && duration > 0) break;
      const f = duration > 0 ? Math.min(1, (p - start) / duration) : 1;
      if (op.type === "line") {
        const x2 = op.x1 + (op.x2 - op.x1) * f;
        const y2 = op.y1 + (op.y2 - op.y1) * f;
        ctx.strokeStyle = op.color;
        ctx.lineWidth = op.width;
        ctx.beginPath();
        ctx.moveTo(X(op.x1), Y(op.y1));
        ctx.lineTo(X(x2), Y(y2));
        ctx.stroke();
        if (f < 1) {
          tip = {
            x: x2,
            y: y2,
            heading: (Math.atan2(op.x2 - op.x1, op.y2 - op.y1) * 180) / Math.PI,
          };
        }
      } else if (op.type === "circle") {
        ctx.strokeStyle = op.color;
        ctx.lineWidth = op.width;
        ctx.beginPath();
        ctx.arc(X(op.x), Y(op.y), op.r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * f);
        ctx.stroke();
      }
      if (f < 1) break;
    }

    const caughtUp = p >= this.total;
    const pose =
      tip ?? (caughtUp ? { x: this.state.x, y: this.state.y, heading: this.state.heading } : null);
    if (this.state.visible && pose) {
      const rad = (pose.heading * Math.PI) / 180;
      const fx = Math.sin(rad);
      const fy = Math.cos(rad);
      const size = 9;
      ctx.fillStyle = "rgba(20, 30, 50, 0.85)";
      ctx.beginPath();
      ctx.moveTo(X(pose.x + fx * size), Y(pose.y + fy * size));
      ctx.lineTo(
        X(pose.x - fx * size * 0.6 + fy * size * 0.6),
        Y(pose.y - fy * size * 0.6 - fx * size * 0.6),
      );
      ctx.lineTo(
        X(pose.x - fx * size * 0.6 - fy * size * 0.6),
        Y(pose.y - fy * size * 0.6 + fx * size * 0.6),
      );
      ctx.closePath();
      ctx.fill();
    }
    return !caughtUp;
  }
}

export function createPen(): PenApi {
  const rec = recorder("hoist/pen");
  const state = createPenState();
  const layer = new PenLayer(state);
  let attached = false;

  const draw = (fn: string, args: unknown[]) => {
    const ops = applyPenCall(state, fn, args);
    rec(fn, args);
    const stage = getStage();
    if (!stage) return;
    if (!attached) {
      stage.add(layer);
      attached = true;
    }
    layer.add(ops, helperEnv().now());
    stage.invalidate();
  };

  const replayQuietly = () => {
    layer.replay(helperEnv().now());
    getStage()?.invalidate();
  };

  const api: PenApi = {
    move: (distance) => draw("move", [distance]),
    turn: (degrees) => draw("turn", [degrees]),
    penUp: () => draw("penUp", []),
    penDown: () => draw("penDown", []),
    color: (name) => draw("color", [name]),
    width: (pixels) => draw("width", [pixels]),
    goto: (x, y) => draw("goto", [x, y]),
    circle: (radius) => draw("circle", [radius]),
    fill: (...args: unknown[]) => draw("fill", args.length ? [args[0]] : []),
    home: () => draw("home", []),
    hide: () => draw("hide", []),
    show: () => draw("show", []),
    speed: (n) => draw("speed", [n]),
    position: () => {
      rec("position", []);
      return { x: tidy(state.x), y: tidy(state.y) };
    },
    heading: () => {
      rec("heading", []);
      return state.heading;
    },
    replay: () => {
      rec("replay", []);
      replayQuietly();
    },
  };
  // Used by the host's replay button; not recorded as a learner call.
  Object.defineProperty(api, REPLAY_QUIETLY, { value: replayQuietly });
  return api;
}
