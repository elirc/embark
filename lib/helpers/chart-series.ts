/**
 * hoist/chart multi-series data: `bar(labels, { series: [{ label, values, color? }, ...] })`.
 *
 * When `options.series` is given, `data` only supplies the category labels:
 * - an array of strings or numbers is the labels themselves: `["Mon", "Tue"]`, `[2023, 2024]`;
 * - any other data form `bar()` accepts (`[{ label, value }]`, `{ Mon: 3, Tue: 5 }`) gives its
 *   labels and its values are ignored. A plain array of numbers counts as labels, as above.
 * Each series needs one finite number per label. `options.labels` still replaces the labels.
 * Series without a `color` take the next colour of `SERIES_PALETTE`.
 */
import { describeValue } from "./env";

export interface ChartSeries {
  label: string;
  values: number[];
  color: string;
}

export const CHART_MAX_SERIES = 8;

/** Default series colours, in order (the first is the single-series default). */
export const SERIES_PALETTE = [
  "#2f6fdf",
  "#e8743b",
  "#19a979",
  "#945ecf",
  "#d64550",
  "#c9a227",
  "#13a4b4",
  "#6c757d",
] as const;

function fail(call: string, detail: string): never {
  throw new TypeError(`${call} ${detail}`);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** True when `options` asks for a multi-series chart (it has a `series` key that is set). */
export function hasSeries(options: unknown): boolean {
  return isRecord(options) && options.series !== undefined;
}

/** The category labels of a multi-series chart, from any form `data` may take. */
export function seriesLabels(call: string, data: unknown, maxPoints: number): string[] {
  let labels: string[];
  if (Array.isArray(data)) {
    labels = data.map((d) => {
      if (typeof d === "string" || typeof d === "number") return String(d);
      if (isRecord(d)) return String(d.label ?? d.name ?? "");
      return fail(
        call,
        `needs the labels to be an array of text or numbers (like ["Mon", "Tue"]) when you give \`series\`. It got ${describeValue(d)} in the array.`,
      );
    });
  } else if (isRecord(data)) {
    labels = Object.keys(data);
  } else {
    fail(
      call,
      `needs the labels as an array (like ["Mon", "Tue"]) when you give \`series\`. It got ${describeValue(data)}.`,
    );
  }
  if (labels.length === 0) fail(call, "needs at least one label to draw.");
  if (labels.length > maxPoints)
    fail(call, `can draw up to ${maxPoints} labels. It got ${labels.length}.`);
  return labels;
}

/** Validate `options.series` against the chart's labels. */
export function readSeries(
  call: string,
  series: unknown,
  labels: readonly string[],
): ChartSeries[] {
  if (!Array.isArray(series)) {
    fail(
      call,
      `takes \`series\` as an array, like [{ label: "North", values: [3, 5] }]. It got ${describeValue(series)}.`,
    );
  }
  if (series.length === 0) fail(call, "needs at least one entry in `series`.");
  if (series.length > CHART_MAX_SERIES)
    fail(call, `can draw up to ${CHART_MAX_SERIES} series. It got ${series.length}.`);
  return series.map((entry, i) => {
    const which = `series ${i + 1}`;
    if (!isRecord(entry)) {
      fail(
        call,
        `needs each series to be an object, like { label: "North", values: [3, 5] }. Series ${i + 1} is ${describeValue(entry)}.`,
      );
    }
    const label =
      typeof entry.label === "string" || typeof entry.label === "number"
        ? String(entry.label)
        : `Series ${i + 1}`;
    const named = typeof entry.label === "string" || typeof entry.label === "number";
    const name = named ? `${which} (${label})` : which;
    const values = entry.values;
    if (!Array.isArray(values)) {
      fail(
        call,
        `needs ${name} to have \`values\`, an array of numbers like [3, 5]. It got ${describeValue(values)}.`,
      );
    }
    if (values.length !== labels.length) {
      fail(
        call,
        `needs ${name} to have one value per label: there ${labels.length === 1 ? "is 1 label" : `are ${labels.length} labels`}, but it has ${values.length} value${values.length === 1 ? "" : "s"}.`,
      );
    }
    const bad = values.findIndex((v) => typeof v !== "number" || !Number.isFinite(v));
    if (bad !== -1) {
      fail(
        call,
        `needs every value to be a number. Value ${bad + 1} (${labels[bad]}) of ${name} is ${describeValue(values[bad])}.`,
      );
    }
    const color =
      typeof entry.color === "string" ? entry.color : SERIES_PALETTE[i % SERIES_PALETTE.length]!;
    return { label, values: values as number[], color };
  });
}

/** Every value drawn by a set of series. */
export const seriesValues = (series: readonly ChartSeries[]): number[] =>
  series.flatMap((s) => s.values);
