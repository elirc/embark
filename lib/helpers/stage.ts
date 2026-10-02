/**
 * The drawing stage shared by hoist/pen, hoist/grid and hoist/chart, plus the HTML overlay
 * hoist/card uses in canvas mode.
 *
 * In canvas mode the frame provides `<canvas id="hoist-stage">` filling the frame and
 * `<div id="hoist-overlay">` above it. In dom mode a 400 x 400 canvas is appended to the page the
 * first time a drawing helper is used. In console mode there is no stage: helpers only record.
 *
 * Units are "stage pixels": CSS pixels, except that a stage smaller than 400 x 400 is scaled
 * down so that at least STAGE_MIN x STAGE_MIN stage pixels always fit (the pen's -200..200 on
 * both axes is always visible, even on a 360 px phone). Layers redraw from their own state, so
 * resizing the frame re-renders everything; pen animation asks for frames until it has caught up.
 */
import { helperEnv } from "./env";

/** The smallest square (in stage pixels) every stage shows. */
export const STAGE_MIN = 400;

/** Scale from stage pixels to CSS pixels for a canvas of `width` x `height` CSS pixels. */
export function stageScale(width: number, height: number): number {
  return Math.min(1, Math.min(width, height) / STAGE_MIN);
}

export interface Layer {
  /** Lower draws first: grid 0, chart 1, pen 2. */
  z: number;
  /** Draw the layer's current state. Return true to ask for another frame (animating). */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, now: number): boolean | void;
}

export class Stage {
  private readonly layers = new Set<Layer>();
  private scheduled = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly overlay: HTMLElement | null,
  ) {
    const view = canvas.ownerDocument?.defaultView;
    if (view && typeof view.ResizeObserver === "function") {
      new view.ResizeObserver(() => this.invalidate()).observe(canvas);
    }
  }

  get width(): number {
    return this.canvas.clientWidth || this.canvas.width || 400;
  }

  get height(): number {
    return this.canvas.clientHeight || this.canvas.height || 400;
  }

  add(layer: Layer): void {
    this.layers.add(layer);
    this.invalidate();
  }

  remove(layer: Layer): void {
    this.layers.delete(layer);
    this.invalidate();
  }

  invalidate(): void {
    if (this.scheduled) return;
    const env = helperEnv();
    if (!env.requestFrame) {
      this.render();
      return;
    }
    this.scheduled = true;
    env.requestFrame(() => {
      this.scheduled = false;
      this.render();
    });
  }

  /** Draw every layer now. */
  render(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const ratio = (this.canvas.ownerDocument?.defaultView?.devicePixelRatio ?? 1) || 1;
    const w = this.width;
    const h = this.height;
    const pw = Math.max(1, Math.round(w * ratio));
    const ph = Math.max(1, Math.round(h * ratio));
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    const scale = stageScale(w, h) || 1;
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    const sw = w / scale;
    const sh = h / scale;
    ctx.clearRect(0, 0, sw, sh);
    let again = false;
    const now = helperEnv().now();
    for (const layer of [...this.layers].sort((a, b) => a.z - b.z)) {
      ctx.save();
      if (layer.draw(ctx, sw, sh, now)) again = true;
      ctx.restore();
    }
    if (again) this.invalidate();
  }
}

let stage: Stage | null | undefined;

/** The stage for this run, created on first use. Null when there is no document. */
export function getStage(): Stage | null {
  if (stage !== undefined) return stage;
  const doc = helperEnv().document;
  if (!doc) return (stage = null);
  let canvas = doc.getElementById("hoist-stage") as HTMLCanvasElement | null;
  if (!canvas) {
    canvas = doc.createElement("canvas");
    canvas.id = "hoist-stage";
    canvas.setAttribute("data-hoist-runtime", "");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Drawing");
    canvas.style.cssText = "display:block;width:400px;height:400px;max-width:100%;";
    doc.body.appendChild(canvas);
  }
  return (stage = new Stage(canvas, doc.getElementById("hoist-overlay")));
}

/** Forget the stage (tests). */
export function resetStage(): void {
  stage = undefined;
}
