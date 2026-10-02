/**
 * hoist/grid: a grid of coloured cells for loop and array lessons (SPEC 4).
 * State and validation live in `grid-model.ts`.
 */
import { applyGridCall, createGridState, gridLayout, type GridState } from "./grid-model";
import { recorder } from "./record";
import { getStage, type Layer } from "./stage";

export interface GridApi {
  size(columns: number, rows?: number): { columns: number; rows: number };
  setCell(x: number, y: number, color: string): void;
  getCell(x: number, y: number): string | null;
  clear(): void;
}

export class GridLayer implements Layer {
  readonly z = 0;
  constructor(private readonly state: GridState) {}

  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const { size, left, top } = gridLayout(this.state, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, top, size * this.state.cols, size * this.state.rows);
    for (const [key, color] of this.state.cells) {
      const [x, y] = key.split(",").map(Number) as [number, number];
      ctx.fillStyle = color;
      ctx.fillRect(left + x * size, top + y * size, size, size);
    }
    ctx.strokeStyle = "rgba(60, 70, 90, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= this.state.cols; c++) {
      ctx.moveTo(left + c * size + 0.5, top);
      ctx.lineTo(left + c * size + 0.5, top + size * this.state.rows);
    }
    for (let r = 0; r <= this.state.rows; r++) {
      ctx.moveTo(left, top + r * size + 0.5);
      ctx.lineTo(left + size * this.state.cols, top + r * size + 0.5);
    }
    ctx.stroke();
  }
}

export function createGrid(): GridApi {
  const rec = recorder("hoist/grid");
  const state = createGridState();
  const layer = new GridLayer(state);
  let attached = false;

  const call = (fn: string, args: unknown[]): unknown => {
    const result = applyGridCall(state, fn, args);
    rec(fn, args);
    const stage = getStage();
    if (stage && fn !== "getCell") {
      if (!attached) {
        stage.add(layer);
        attached = true;
      }
      stage.invalidate();
    }
    return result;
  };

  return {
    size: (columns, rows) =>
      call("size", rows === undefined ? [columns] : [columns, rows]) as {
        columns: number;
        rows: number;
      },
    setCell: (x, y, color) => {
      call("setCell", [x, y, color]);
    },
    getCell: (x, y) => call("getCell", [x, y]) as string | null,
    clear: () => {
      call("clear", []);
    },
  };
}
