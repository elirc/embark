/**
 * hoist/chart data handling and scales, with no drawing (shared with the canvas description).
 *
 * Data may be:
 * - an array of numbers: `[3, 5, 2]` (labels 1, 2, 3 unless `options.labels` is given);
 * - an array of `{ label, value }` objects;
 * - an object of label -> number: `{ Mon: 3, Tue: 5 }`.
 *
 * With `options.series`, `data` only gives the labels and each series brings its own values
 * (see chart-series.ts).
 */
import {
  hasSeries,
  readSeries,
  seriesLabels,
  seriesValues,
  type ChartSeries,
} from "./chart-series";
import { describeValue } from "./env";

export interface ChartOptions {
  title?: string;
  color?: string;
  labels?: string[];
  xLabel?: string;
  yLabel?: string;
  min?: number;
  max?: number;
  /** Several series over the same labels (read by `readSeries`, not kept in `options`). */
  series?: { label?: string | number; values: number[]; color?: string }[];
}

export interface ChartData {
  labels: string[];
  values: number[];
}

export interface ChartState extends ChartData {
  type: "bar" | "line";
  options: ChartOptions;
  /** Set for multi-series charts; `values` then holds the first series' values. */
  series?: ChartSeries[];
}

export const CHART_MAX_POINTS = 200;

function fail(call: string, detail: string): never {
  throw new TypeError(`${call} ${detail}`);
}

export function normalizeData(call: string, data: unknown, options: ChartOptions = {}): ChartData {
  let labels: string[] = [];
  let values: unknown[] = [];
  if (Array.isArray(data)) {
    if (data.every((d) => typeof d === "object" && d !== null && !Array.isArray(d))) {
      for (const d of data as Record<string, unknown>[]) {
        labels.push(String(d.label ?? d.name ?? ""));
        values.push(d.value);
      }
    } else {
      values = data;
      labels = data.map((_, i) => String(i + 1));
    }
  } else if (typeof data === "object" && data !== null) {
    labels = Object.keys(data);
    values = Object.values(data);
  } else {
    fail(
      call,
      `needs an array of numbers (like [3, 5, 2]) or an object (like { Mon: 3, Tue: 5 }). It got ${describeValue(data)}.`,
    );
  }
  if (values.length === 0) fail(call, "needs at least one value to draw.");
  if (values.length > CHART_MAX_POINTS)
    fail(call, `can draw up to ${CHART_MAX_POINTS} values. It got ${values.length}.`);
  const bad = values.findIndex((v) => typeof v !== "number" || !Number.isFinite(v));
  if (bad !== -1) {
    fail(
      call,
      `needs every value to be a number. Value ${bad + 1} (${labels[bad]}) is ${describeValue(values[bad])}.`,
    );
  }
  if (options.labels) labels = values.map((_, i) => String(options.labels![i] ?? labels[i]));
  return { labels, values: values as number[] };
}

/** "Nice" axis bounds and ticks (1, 2, 2.5 or 5 x a power of ten). */
export function niceScale(
  min: number,
  max: number,
  maxTicks = 5,
): { min: number; max: number; step: number; ticks: number[] } {
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (lo === hi) {
    if (lo === 0) hi = 1;
    else if (lo > 0) lo = 0;
    else hi = 0;
  }
  const rough = (hi - lo) / Math.max(1, maxTicks);
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = niceMin; t <= niceMax + step / 2; t += step) ticks.push(Math.round(t * 1e9) / 1e9);
  return { min: niceMin, max: niceMax, step, ticks };
}

/** The value range a chart's axis covers (always includes 0 for bar charts). */
export function chartScale(state: ChartState) {
  const values = state.series?.length ? seriesValues(state.series) : state.values;
  const lo = state.options.min ?? Math.min(...values, ...(state.type === "bar" ? [0] : []));
  const hi = state.options.max ?? Math.max(...values, ...(state.type === "bar" ? [0] : []));
  return niceScale(lo, hi);
}

export function readOptions(call: string, options: unknown): ChartOptions {
  if (options === undefined) return {};
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError(
      `${call} takes options as an object, like { title: "Rain" }. It got ${describeValue(options)}.`,
    );
  }
  const o = options as Record<string, unknown>;
  const out: ChartOptions = {};
  if (typeof o.title === "string") out.title = o.title;
  if (typeof o.color === "string") out.color = o.color;
  if (typeof o.xLabel === "string") out.xLabel = o.xLabel;
  if (typeof o.yLabel === "string") out.yLabel = o.yLabel;
  if (Array.isArray(o.labels)) out.labels = o.labels.map(String);
  if (typeof o.min === "number" && Number.isFinite(o.min)) out.min = o.min;
  if (typeof o.max === "number" && Number.isFinite(o.max)) out.max = o.max;
  return out;
}

export function applyChartCall(fn: string, args: readonly unknown[]): ChartState | null {
  if (fn !== "bar" && fn !== "line") return null;
  const call = `${fn}(data, options)`;
  const options = readOptions(call, args[1]);
  if (hasSeries(args[1])) {
    let labels = seriesLabels(call, args[0], CHART_MAX_POINTS);
    if (options.labels) labels = labels.map((l, i) => String(options.labels![i] ?? l));
    const series = readSeries(call, (args[1] as { series: unknown }).series, labels);
    return { type: fn, labels, values: series[0]!.values, options, series };
  }
  return { type: fn, ...normalizeData(call, args[0], options), options };
}

export function simulateChart(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): ChartState | null {
  let state: ChartState | null = null;
  for (const call of calls) {
    if (call.fn === "clear") state = null;
    else {
      try {
        state = applyChartCall(call.fn, call.args) ?? state;
      } catch {
        // ignore
      }
    }
  }
  return state;
}
