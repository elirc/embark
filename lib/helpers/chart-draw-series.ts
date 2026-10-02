/**
 * Drawing for multi-series hoist/chart charts (grouped bars, one line per series, legend).
 * Single-series charts are drawn by `ChartLayer` in chart.ts exactly as before.
 */
import type { ChartSeries } from "./chart-series";

export interface PlotBox {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Canvas y for a value. */
  yOf: (v: number) => number;
}

const LEGEND_ROW = 16;
const SWATCH = 10;
const SWATCH_GAP = 4;
const ITEM_GAP = 12;

function textWidth(ctx: CanvasRenderingContext2D, text: string): number {
  // Test doubles may return nothing; fall back to an estimate.
  const measured = ctx.measureText(text) as TextMetrics | undefined;
  return typeof measured?.width === "number" ? measured.width : text.length * 7;
}

/** Legend items split into rows no wider than `maxWidth` (at least one item per row). */
export function legendRows(
  ctx: CanvasRenderingContext2D,
  series: readonly ChartSeries[],
  maxWidth: number,
): { series: ChartSeries; width: number }[][] {
  ctx.font = "12px system-ui, sans-serif";
  const rows: { series: ChartSeries; width: number }[][] = [];
  let row: { series: ChartSeries; width: number }[] = [];
  let used = 0;
  for (const s of series) {
    const width = SWATCH + SWATCH_GAP + textWidth(ctx, s.label);
    const extra = row.length ? ITEM_GAP + width : width;
    if (row.length && used + extra > maxWidth) {
      rows.push(row);
      row = [];
      used = 0;
    }
    used += row.length ? ITEM_GAP + width : width;
    row.push({ series: s, width });
  }
  if (row.length) rows.push(row);
  return rows;
}

/** Height the legend takes above the plot. */
export const legendHeight = (rows: number) => rows * LEGEND_ROW;

/** Draw the legend right-aligned to `right`, its first row centred on `top + 8`. */
export function drawLegend(
  ctx: CanvasRenderingContext2D,
  rows: { series: ChartSeries; width: number }[][],
  right: number,
  top: number,
  ink: string,
): void {
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  rows.forEach((row, r) => {
    const total = row.reduce((sum, item, i) => sum + item.width + (i ? ITEM_GAP : 0), 0);
    let x = right - total;
    const y = top + r * LEGEND_ROW + LEGEND_ROW / 2;
    for (const item of row) {
      ctx.fillStyle = item.series.color;
      ctx.fillRect(x, y - SWATCH / 2, SWATCH, SWATCH);
      ctx.fillStyle = ink;
      ctx.fillText(item.series.label, x + SWATCH + SWATCH_GAP, y);
      x += item.width + ITEM_GAP;
    }
  });
}

/** Grouped bars: one bar per series inside each label's slot. */
export function drawSeriesBars(
  ctx: CanvasRenderingContext2D,
  series: readonly ChartSeries[],
  box: PlotBox,
  zero: number,
): void {
  const n = series[0]?.values.length ?? 0;
  if (n === 0) return;
  const slot = box.width / n;
  const barW = (slot * 0.7) / series.length;
  series.forEach((s, j) => {
    ctx.fillStyle = s.color;
    s.values.forEach((v, i) => {
      const x = box.left + i * slot + slot * 0.15 + j * barW;
      const y = box.yOf(v);
      ctx.fillRect(x + barW * 0.05, Math.min(y, zero), barW * 0.9, Math.abs(zero - y));
    });
  });
}

/** One line (with a dot at each value) per series. */
export function drawSeriesLines(
  ctx: CanvasRenderingContext2D,
  series: readonly ChartSeries[],
  box: PlotBox,
): void {
  const n = series[0]?.values.length ?? 0;
  if (n === 0) return;
  const slot = box.width / n;
  const xOf = (i: number) => box.left + i * slot + slot / 2;
  ctx.lineWidth = 2;
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    s.values.forEach((v, i) => {
      if (i === 0) ctx.moveTo(xOf(i), box.yOf(v));
      else ctx.lineTo(xOf(i), box.yOf(v));
    });
    ctx.stroke();
    s.values.forEach((v, i) => {
      ctx.beginPath();
      ctx.arc(xOf(i), box.yOf(v), 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}
