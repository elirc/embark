/**
 * hoist/chart: bar and line charts on the canvas stage (SPEC 4). One chart at a time: each
 * `bar()` or `line()` call replaces the previous chart; `clear()` removes it.
 */
import {
  drawLegend,
  drawSeriesBars,
  drawSeriesLines,
  legendHeight,
  legendRows,
} from "./chart-draw-series";
import { applyChartCall, chartScale, type ChartOptions, type ChartState } from "./chart-model";
import { recorder } from "./record";
import { getStage, type Layer } from "./stage";

export interface ChartApi {
  bar(data: unknown, options?: ChartOptions): void;
  line(data: unknown, options?: ChartOptions): void;
  clear(): void;
}

const INK = "#2b3445";
const GRID = "rgba(60, 70, 90, 0.18)";
const DEFAULT_COLOR = "#2f6fdf";

function formatTick(n: number): string {
  return Math.abs(n) >= 1000 ? n.toLocaleString("en") : String(Math.round(n * 1000) / 1000);
}

export class ChartLayer implements Layer {
  readonly z = 1;
  state: ChartState | null = null;

  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const state = this.state;
    if (!state) return;
    const scale = chartScale(state);
    // Multi-series charts get a legend between the title and the plot.
    const series = state.series?.length ? state.series : null;
    const legend = series ? legendRows(ctx, series, Math.max(10, w - 52 - 16)) : [];
    const legendTop = state.options.title ? 32 : 8;
    const pad = {
      left: 52,
      right: 16,
      top: series ? legendTop + legendHeight(legend.length) + 8 : state.options.title ? 36 : 16,
      bottom: state.options.xLabel ? 52 : 36,
    };
    const plotW = Math.max(10, w - pad.left - pad.right);
    const plotH = Math.max(10, h - pad.top - pad.bottom);
    const yOf = (v: number) =>
      pad.top + plotH - ((v - scale.min) / (scale.max - scale.min)) * plotH;
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = INK;

    if (state.options.title) {
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state.options.title, pad.left + plotW / 2, 22);
      ctx.font = "12px system-ui, sans-serif";
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const t of scale.ticks) {
      const y = yOf(t);
      ctx.strokeStyle = GRID;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillText(formatTick(t), pad.left - 6, y);
    }

    const n = state.values.length;
    const slot = plotW / n;
    const color = state.options.color ?? DEFAULT_COLOR;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (series) {
      const box = { left: pad.left, top: pad.top, width: plotW, height: plotH, yOf };
      if (state.type === "bar")
        drawSeriesBars(ctx, series, box, yOf(Math.max(scale.min, Math.min(scale.max, 0))));
      else drawSeriesLines(ctx, series, box);
    } else if (state.type === "bar") {
      const zero = yOf(Math.max(scale.min, Math.min(scale.max, 0)));
      state.values.forEach((v, i) => {
        const x = pad.left + i * slot + slot * 0.15;
        const y = yOf(v);
        ctx.fillRect(x, Math.min(y, zero), slot * 0.7, Math.abs(zero - y));
      });
    } else {
      ctx.lineWidth = 2;
      ctx.beginPath();
      state.values.forEach((v, i) => {
        const x = pad.left + i * slot + slot / 2;
        if (i === 0) ctx.moveTo(x, yOf(v));
        else ctx.lineTo(x, yOf(v));
      });
      ctx.stroke();
      state.values.forEach((v, i) => {
        ctx.beginPath();
        ctx.arc(pad.left + i * slot + slot / 2, yOf(v), 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const every = Math.ceil(n / Math.max(1, Math.floor(plotW / 40)));
    state.labels.forEach((label, i) => {
      if (i % every === 0) ctx.fillText(label, pad.left + i * slot + slot / 2, pad.top + plotH + 6);
    });
    if (state.options.xLabel)
      ctx.fillText(state.options.xLabel, pad.left + plotW / 2, pad.top + plotH + 26);
    if (state.options.yLabel) {
      ctx.save();
      ctx.translate(14, pad.top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = "middle";
      ctx.fillText(state.options.yLabel, 0, 0);
      ctx.restore();
    }
    if (series) drawLegend(ctx, legend, pad.left + plotW, legendTop, INK);
  }
}

export function createChart(): ChartApi {
  const rec = recorder("hoist/chart");
  const layer = new ChartLayer();
  let attached = false;

  const show = (state: ChartState | null) => {
    layer.state = state;
    const stage = getStage();
    if (!stage) return;
    if (!attached) {
      stage.add(layer);
      attached = true;
    }
    stage.invalidate();
  };

  const draw = (fn: "bar" | "line", data: unknown, options: unknown) => {
    const args = options === undefined ? [data] : [data, options];
    const state = applyChartCall(fn, args);
    rec(fn, args);
    show(state);
  };

  return {
    bar: (data, options) => draw("bar", data, options),
    line: (data, options) => draw("line", data, options),
    clear: () => {
      rec("clear", []);
      show(null);
    },
  };
}
