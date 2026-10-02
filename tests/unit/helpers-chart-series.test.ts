import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChartLayer, createChart } from "@/lib/helpers/chart";
import { legendRows } from "@/lib/helpers/chart-draw-series";
import { applyChartCall, chartScale, simulateChart } from "@/lib/helpers/chart-model";
import {
  CHART_MAX_SERIES,
  SERIES_PALETTE,
  hasSeries,
  readSeries,
  seriesLabels,
} from "@/lib/helpers/chart-series";
import { setHelperEnv } from "@/lib/helpers/env";
import { resetHelpers } from "@/lib/helpers";
import { setRecordSink } from "@/lib/helpers/record";
import { describeCanvas } from "@/lib/runner/describe";
import { serialize } from "@/lib/runner/serialize";
import { fakeContext, recordCalls, stubCanvas } from "./helpers-fakes";

const north = { label: "North", values: [3, 5, 2, 1] };
const south = { label: "South", values: [4, 4, 6, 2], color: "teal" };
const quarters = ["Q1", "Q2", "Q3", "Q4"];
const call = "bar(data, options)";

beforeEach(() => {
  resetHelpers();
  setHelperEnv({});
});

afterEach(() => {
  setRecordSink(null);
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("chart series data", () => {
  it("reads the labels from any data form", () => {
    expect(seriesLabels(call, ["Mon", "Tue"], 200)).toEqual(["Mon", "Tue"]);
    expect(seriesLabels(call, [2023, 2024], 200)).toEqual(["2023", "2024"]);
    expect(seriesLabels(call, [{ label: "a", value: 1 }, { name: "b" }, {}], 200)).toEqual([
      "a",
      "b",
      "",
    ]);
    expect(seriesLabels(call, { Mon: 3, Tue: 5 }, 200)).toEqual(["Mon", "Tue"]);
    expect(() => seriesLabels(call, "Mon", 200)).toThrow(
      'bar(data, options) needs the labels as an array (like ["Mon", "Tue"]) when you give `series`. It got the text "Mon".',
    );
    expect(() => seriesLabels(call, [true], 200)).toThrow(
      "needs the labels to be an array of text or numbers",
    );
    expect(() => seriesLabels(call, [], 200)).toThrow("needs at least one label to draw.");
    expect(() => seriesLabels(call, ["a", "b", "c"], 2)).toThrow(
      "can draw up to 2 labels. It got 3.",
    );
  });

  it("validates each series and fills in default colours and labels", () => {
    expect(readSeries(call, [north, south, { values: [1, 1, 1, 1] }], quarters)).toEqual([
      { label: "North", values: [3, 5, 2, 1], color: SERIES_PALETTE[0] },
      { label: "South", values: [4, 4, 6, 2], color: "teal" },
      { label: "Series 3", values: [1, 1, 1, 1], color: SERIES_PALETTE[2] },
    ]);
    expect(() => readSeries(call, "North", quarters)).toThrow(
      "bar(data, options) takes `series` as an array",
    );
    expect(() => readSeries(call, [], quarters)).toThrow("needs at least one entry in `series`.");
    expect(() => readSeries(call, new Array(CHART_MAX_SERIES + 1).fill(north), quarters)).toThrow(
      `can draw up to ${CHART_MAX_SERIES} series. It got ${CHART_MAX_SERIES + 1}.`,
    );
    expect(() => readSeries(call, [north, 5], quarters)).toThrow(
      'needs each series to be an object, like { label: "North", values: [3, 5] }. Series 2 is the number 5.',
    );
    expect(() => readSeries(call, [{ label: "North" }], quarters)).toThrow(
      "needs series 1 (North) to have `values`, an array of numbers like [3, 5]. It got nothing (undefined).",
    );
    expect(() => readSeries(call, [{ label: "North", values: [1, 2] }], quarters)).toThrow(
      "needs series 1 (North) to have one value per label: there are 4 labels, but it has 2 values.",
    );
    expect(() => readSeries(call, [{ values: [1, 2] }], ["only"])).toThrow(
      "needs series 1 to have one value per label: there is 1 label, but it has 2 values.",
    );
    expect(() =>
      readSeries(call, [north, { label: "South", values: [1, "2", 3, 4] }], quarters),
    ).toThrow(
      'needs every value to be a number. Value 2 (Q2) of series 2 (South) is the text "2".',
    );
    expect(() => readSeries(call, [{ values: [1, NaN, 3, 4] }], quarters)).toThrow(
      "Value 2 (Q2) of series 1 is NaN (not a number).",
    );
    expect(hasSeries({ series: [] })).toBe(true);
    expect(hasSeries({ series: undefined, title: "x" })).toBe(false);
    expect(hasSeries([1])).toBe(false);
  });

  it("builds a multi-series state and keeps single-series states unchanged", () => {
    const state = applyChartCall("bar", [quarters, { series: [north, south], title: "Rain" }])!;
    expect(state).toEqual({
      type: "bar",
      labels: quarters,
      values: [3, 5, 2, 1],
      options: { title: "Rain" },
      series: [
        { label: "North", values: [3, 5, 2, 1], color: SERIES_PALETTE[0] },
        { label: "South", values: [4, 4, 6, 2], color: "teal" },
      ],
    });
    // Labels from labelled data (values ignored), replaced in order by options.labels.
    expect(
      applyChartCall("line", [
        { Mon: 0, Tue: 0 },
        { series: [{ values: [1, 2] }], labels: ["M"] },
      ])?.labels,
    ).toEqual(["M", "Tue"]);
    const single = applyChartCall("bar", [[1, 2], { title: "x" }])!;
    expect(single).toEqual({
      type: "bar",
      labels: ["1", "2"],
      values: [1, 2],
      options: { title: "x" },
    });
    expect(single).not.toHaveProperty("series");
    expect(() => applyChartCall("bar", [quarters, { series: [] }])).toThrow(TypeError);
    expect(() => applyChartCall("bar", [quarters, { series: null }])).toThrow(
      "takes `series` as an array",
    );
    expect(
      simulateChart([
        { fn: "bar", args: [quarters, { series: [north] }] },
        { fn: "line", args: [quarters, { series: [{ values: [1] }] }] },
      ])?.type,
    ).toBe("bar");
  });

  it("scales over every series", () => {
    const bar = applyChartCall("bar", [quarters, { series: [north, { values: [9, 1, 1, -3] }] }])!;
    expect(chartScale(bar)).toMatchObject({ min: -5, max: 10 });
    const line = applyChartCall("line", [quarters, { series: [north, south] }])!;
    expect(chartScale(line)).toMatchObject({ min: 1, max: 6 });
    const forced = applyChartCall("bar", [quarters, { series: [north], min: -10, max: 100 }])!;
    expect(chartScale(forced)).toMatchObject({ min: -25, max: 100 });
  });
});

describe("chart series drawing", () => {
  it("records the call as passed and draws grouped bars with a legend", () => {
    const fake = stubCanvas();
    setHelperEnv({ mode: "canvas", document });
    const calls = recordCalls();
    const chart = createChart();
    const options = { series: [north, south], title: "Rain" };
    chart.bar(quarters, options);
    expect(calls).toEqual([["hoist/chart", "bar", quarters, options]]);
    const layer = new ChartLayer();
    layer.state = applyChartCall("bar", [quarters, options]);
    const own = fakeContext();
    layer.draw(own.ctx, 400, 400);
    // 8 bars plus 2 legend swatches.
    expect(own.calls.filter((c) => c[0] === "fillRect")).toHaveLength(10);
    expect(fake.calls).toContainEqual(["=fillStyle", SERIES_PALETTE[0]]);
    expect(fake.calls).toContainEqual(["=fillStyle", "teal"]);
    expect(fake.calls).toContainEqual([
      "fillText",
      "North",
      expect.any(Number),
      expect.any(Number),
    ]);
    expect(fake.calls).toContainEqual([
      "fillText",
      "South",
      expect.any(Number),
      expect.any(Number),
    ]);
    expect(fake.calls).toContainEqual(["fillText", "Q3", expect.any(Number), expect.any(Number)]);
    expect(() => chart.bar(quarters, { series: [{ values: [1] }] })).toThrow(TypeError);
    expect(calls).toHaveLength(1);
  });

  it("draws one line per series", () => {
    const layer = new ChartLayer();
    layer.state = applyChartCall("line", [quarters, { series: [north, south] }]);
    const own = fakeContext();
    layer.draw(own.ctx, 400, 400);
    expect(own.calls.filter((c) => c[0] === "stroke").length).toBeGreaterThanOrEqual(2);
    expect(own.calls.filter((c) => c[0] === "arc")).toHaveLength(8);
    expect(own.calls).toContainEqual(["=strokeStyle", "teal"]);
  });

  it("wraps the legend into rows that fit", () => {
    const { ctx } = fakeContext();
    const many = readSeries(
      call,
      Array.from({ length: 8 }, (_, i) => ({ label: `Region ${i + 1}`, values: [1] })),
      ["a"],
    );
    expect(legendRows(ctx, many, 1000)).toHaveLength(1);
    const rows = legendRows(ctx, many, 200);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.flat()).toHaveLength(8);
    expect(legendRows(ctx, many, 1)).toHaveLength(8);
  });
});

describe("chart series description", () => {
  const describeCalls = (fn: string, ...args: unknown[]) =>
    describeCanvas([{ helper: "hoist/chart", fn, args: args.map((a) => serialize(a)), at: 0 }]);

  it("lists each series", () => {
    expect(describeCalls("bar", quarters, { series: [north, south], title: "Rain" })).toBe(
      'Bar chart "Rain" with 2 series over 4 labels (Q1, Q2, Q3, Q4): North 3, 5, 2, 1; South 4, 4, 6, 2 (lowest 1, highest 6).',
    );
    const labels = Array.from({ length: 10 }, (_, i) => `L${i}`);
    expect(
      describeCalls("line", labels, {
        series: [{ values: labels.map((_, i) => i * 1.25) }],
      }),
    ).toBe(
      "Line chart with 1 series over 10 labels (L0, L1, L2, L3, L4, L5, L6, L7, …): Series 1 0, 1.3, 2.5, 3.8, 5, 6.3, 7.5, 8.8, … (lowest 0, highest 11.3).",
    );
    expect(describeCalls("bar", ["only"], { series: [{ label: "A", values: [2] }] })).toBe(
      "Bar chart with 1 series over 1 label (only): A 2 (lowest 2, highest 2).",
    );
  });
});
