/**
 * Predicates over hoist/chart calls (`helper: "hoist/chart"`). Both look at the chart on screen
 * at the end of the run: the LAST `bar`/`line` call, unless a `clear()` came after it.
 *
 * - `chartShows [data?, options?]`: the last chart's data (its first argument) deep-equals
 *   `data`, and every key of `options` deep-equals the same option of the chart (other option
 *   keys are ignored). Pass `null` (or leave it out) to skip either part:
 *   `[null, { title: "Rain" }]` only checks the title. Numbers compare with a 1e-9 tolerance.
 * - `chartSeries [kind, min?]`: the last chart is a `"bar"` or `"line"` chart (`"any"` accepts
 *   both) drawing at least `min` series (default 1). A chart without the `series` option has 1.
 *
 * The "Found" text describes the learner's chart, never the expected values.
 */
import { applyChartCall } from "@/lib/helpers/chart-model";
import { deserialize } from "@/lib/runner/serialize";
import type { HelperCall, SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized, typeLabel } from "../equal";
import { describeValue } from "../feedback";
import type { HelperCallPredicate } from "../types";

/** Numbers in chart data may carry float noise (0.1 + 0.2), as helper arguments do. */
const TOLERANCE = 1e-9;

type ObjectValue = Extract<SerializedValue, { type: "object" }>;

type Shown =
  | { kind: "none" }
  | { kind: "cleared" }
  | { kind: "chart"; call: HelperCall; type: "bar" | "line" };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The chart on screen after `calls`. */
function shownChart(calls: readonly HelperCall[]): Shown {
  let shown: Shown = { kind: "none" };
  for (const call of calls) {
    if (call.helper !== "hoist/chart") continue;
    if (call.fn === "bar" || call.fn === "line") shown = { kind: "chart", call, type: call.fn };
    else if (call.fn === "clear" && shown.kind === "chart") shown = { kind: "cleared" };
  }
  return shown;
}

const NO_CHART = { pass: false, actual: "no chart was drawn" } as const;
const CLEARED = { pass: false, actual: "the chart was cleared" } as const;

const optionsOf = (call: HelperCall): ObjectValue | undefined => {
  const options = call.args[1];
  return options?.type === "object" ? options : undefined;
};

const optionOf = (options: ObjectValue | undefined, key: string) =>
  options?.entries.find((e) => e.key === key)?.value;

/** How many series a recorded call draws (1 without the `series` option). */
function seriesCount(call: HelperCall): number {
  const series = optionOf(optionsOf(call), "series");
  return series?.type === "array" && series.items.length > 0 ? series.items.length : 1;
}

/** "a line chart of 5 values with title "Rain"" / "a bar chart with 2 series over 4 labels". */
export function describeChartCall(call: HelperCall, type: "bar" | "line"): string {
  let size = "";
  try {
    const state = applyChartCall(
      type,
      call.args.map((a) => deserialize(a)),
    );
    if (state?.series && state.series.length > 0) {
      size = ` with ${state.series.length} series over ${plural(state.labels.length, "label")}`;
    } else if (state) {
      size = ` of ${plural(state.values.length, "value")}`;
    }
  } catch {
    // The call was recorded, so it drew; describe it without a size.
  }
  const title = optionOf(optionsOf(call), "title");
  const titled = title?.type === "string" ? ` with title ${describeValue(title)}` : "";
  return `a ${type} chart${size}${titled}`;
}

function badArgs(message: string) {
  return { pass: false, actual: `the check's args are not valid: ${message}` };
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Why the chart's options do not include `wanted`, in terms of the chart's own options. */
function optionMismatch(call: HelperCall, wanted: Record<string, unknown>): string | undefined {
  const options = optionsOf(call);
  for (const [key, want] of Object.entries(wanted)) {
    const expected = toSerialized(want);
    const actual = optionOf(options, key);
    if (!actual || actual.type === "undefined") {
      if (expected.type === "undefined") continue;
      return options ? `the chart has no \`${key}\` option` : "the chart was drawn without options";
    }
    // Compare inside the whole options object, so shared references resolve.
    const projected: ObjectValue = { ...options!, entries: [{ key, value: actual }] };
    if (!serializedEqual(projected, toSerialized({ [key]: want }), { tolerance: TOLERANCE })) {
      const typeNote =
        actual.type !== expected.type ? ` (${typeLabel(actual)}, not ${typeLabel(expected)})` : "";
      return `the chart's \`${key}\` option is ${describeValue(actual)}${typeNote}`;
    }
  }
  return undefined;
}

export const chartShows: HelperCallPredicate = (calls, args) => {
  const [data, options] = args;
  if (options !== undefined && options !== null && !isPlainObject(options)) {
    return badArgs(
      'chartShows takes [data, options?] with options as an object, as in [null, { title: "Rain" }]',
    );
  }
  const shown = shownChart(calls);
  if (shown.kind === "none") return NO_CHART;
  if (shown.kind === "cleared") return CLEARED;
  const { call } = shown;
  if (data !== undefined && data !== null) {
    const actual = call.args[0] ?? toSerialized(undefined);
    if (!serializedEqual(actual, toSerialized(data), { tolerance: TOLERANCE })) {
      return { pass: false, actual: `the chart's data is ${describeValue(actual)}` };
    }
  }
  if (isPlainObject(options)) {
    const reason = optionMismatch(call, options);
    if (reason !== undefined) {
      return {
        pass: false,
        actual: `${reason} (the last chart is ${describeChartCall(call, shown.type)})`,
      };
    }
  }
  return { pass: true };
};

export const chartSeries: HelperCallPredicate = (calls, args) => {
  const [kind, min] = args;
  if (kind !== "bar" && kind !== "line" && kind !== "any") {
    return badArgs('chartSeries needs a kind ("bar", "line" or "any"), as in ["bar", 2]');
  }
  if (min !== undefined && (typeof min !== "number" || !Number.isFinite(min) || min < 1)) {
    return badArgs("chartSeries takes an optional minimum number of series of 1 or more");
  }
  const want = (min as number | undefined) ?? 1;
  const shown = shownChart(calls);
  if (shown.kind === "none") return NO_CHART;
  if (shown.kind === "cleared") return CLEARED;
  const count = seriesCount(shown.call);
  if ((kind === "any" || kind === shown.type) && count >= want) return { pass: true };
  const what = describeChartCall(shown.call, shown.type);
  return {
    pass: false,
    actual: `the last chart is ${what}${count === 1 ? " (1 series)" : ""}`,
  };
};
