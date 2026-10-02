// @vitest-environment node
import { describe, expect, it } from "vitest";
import { helperCallPredicates } from "@/lib/checker/predicates";
import { chartSeries, chartShows, describeChartCall } from "@/lib/checker/predicates/chart";
import { call } from "../fixtures/sandbox/fake-sandbox";

const chart = (fn: string, ...args: unknown[]) => call("hoist/chart", fn, ...args);
const rain = { Mon: 3, Tue: 12, Wed: 0, Thu: 7, Fri: 4 };
const quarters = ["Q1", "Q2", "Q3", "Q4"];
const twoSeries = {
  title: "Sales",
  series: [
    { label: "North", values: [3, 5, 2, 1] },
    { label: "South", values: [4, 4, 6, 2] },
  ],
};

describe("chart predicates", () => {
  it("are registered by name", () => {
    expect(helperCallPredicates.chartShows).toBe(chartShows);
    expect(helperCallPredicates.chartSeries).toBe(chartSeries);
  });

  it("describe the learner's chart", () => {
    expect(describeChartCall(chart("line", [1, 2, 3, 4, 5], { title: "Rain" }), "line")).toBe(
      'a line chart of 5 values with title "Rain"',
    );
    expect(describeChartCall(chart("bar", [1]), "bar")).toBe("a bar chart of 1 value");
    expect(describeChartCall(chart("bar", quarters, twoSeries), "bar")).toBe(
      'a bar chart with 2 series over 4 labels with title "Sales"',
    );
    // A call the model cannot read (it was never really drawn) is still described.
    expect(describeChartCall(chart("bar", "oops"), "bar")).toBe("a bar chart");
  });
});

describe("chartShows", () => {
  it("compares the last chart's data", () => {
    const calls = [chart("bar", [1, 2]), chart("bar", rain, { title: "Rain" })];
    expect(chartShows(calls, [rain])).toEqual({ pass: true });
    expect(chartShows(calls, [{ Mon: 3, Tue: 12, Wed: 0, Thu: 7, Fri: 4 + 1e-12 }])).toEqual({
      pass: true,
    });
    expect(chartShows(calls, [[1, 2]])).toEqual({
      pass: false,
      actual: "the chart's data is { Mon: 3, Tue: 12, Wed: 0, Thu: 7, Fri: 4 }",
    });
    expect(chartShows([chart("line", [3, 5, 2])], [[3, 5, 9]])).toEqual({
      pass: false,
      actual: "the chart's data is [3, 5, 2]",
    });
    expect(chartShows(calls, [])).toEqual({ pass: true });
  });

  it("compares only the listed options", () => {
    const calls = [chart("bar", rain, { title: "Rain", color: "red", yLabel: "mm" })];
    expect(chartShows(calls, [null, { title: "Rain" }])).toEqual({ pass: true });
    expect(chartShows(calls, [undefined, { title: "Rain", color: "red" }])).toEqual({ pass: true });
    expect(chartShows(calls, [rain, { color: "red" }])).toEqual({ pass: true });
    expect(chartShows(calls, [null, { color: "blue" }])).toEqual({
      pass: false,
      actual:
        'the chart\'s `color` option is "red" (the last chart is a bar chart of 5 values with title "Rain")',
    });
    expect(chartShows(calls, [null, { xLabel: "Day" }])).toEqual({
      pass: false,
      actual:
        'the chart has no `xLabel` option (the last chart is a bar chart of 5 values with title "Rain")',
    });
    expect(chartShows(calls, [null, { xLabel: undefined }])).toEqual({ pass: true });
    expect(chartShows([chart("bar", rain, { min: "0" })], [null, { min: 0 }])).toEqual({
      pass: false,
      actual:
        'the chart\'s `min` option is "0" (text, not a number) (the last chart is a bar chart of 5 values)',
    });
    expect(chartShows([chart("line", [1, 2])], [null, { title: "Rain" }])).toEqual({
      pass: false,
      actual: "the chart was drawn without options (the last chart is a line chart of 2 values)",
    });
  });

  it("checks series options deeply", () => {
    const calls = [chart("bar", quarters, twoSeries)];
    expect(chartShows(calls, [quarters, { series: twoSeries.series }])).toEqual({ pass: true });
    const result = chartShows(calls, [
      null,
      { series: [{ label: "North", values: [3, 5, 2, 1] }] },
    ]);
    expect(result.pass).toBe(false);
    expect(result.actual).toMatch(/^the chart's `series` option is \[/);
    expect(result.actual).toContain("with 2 series over 4 labels");
  });

  it("needs a chart on screen", () => {
    expect(chartShows([], [[1]])).toEqual({ pass: false, actual: "no chart was drawn" });
    expect(chartShows([call("hoist/card", "render", {})], [])).toEqual({
      pass: false,
      actual: "no chart was drawn",
    });
    expect(chartShows([chart("clear")], [])).toEqual({ pass: false, actual: "no chart was drawn" });
    expect(chartShows([chart("bar", [1]), chart("clear")], [[1]])).toEqual({
      pass: false,
      actual: "the chart was cleared",
    });
    expect(chartShows([chart("bar", [9]), chart("clear"), chart("line", [1])], [[1]])).toEqual({
      pass: true,
    });
  });

  it("rejects bad args", () => {
    expect(chartShows([chart("bar", [1])], [null, "red"])).toEqual({
      pass: false,
      actual:
        'the check\'s args are not valid: chartShows takes [data, options?] with options as an object, as in [null, { title: "Rain" }]',
    });
    expect(chartShows([chart("bar", [1])], [null, [1]]).pass).toBe(false);
  });
});

describe("chartSeries", () => {
  const multi = [chart("bar", quarters, twoSeries)];
  const single = [chart("line", [1, 2, 3], { title: "Rain" })];

  it("checks the kind and number of series of the last chart", () => {
    expect(chartSeries(multi, ["bar", 2])).toEqual({ pass: true });
    expect(chartSeries(multi, ["any", 1])).toEqual({ pass: true });
    expect(chartSeries(multi, ["bar"])).toEqual({ pass: true });
    expect(chartSeries(single, ["line", 1])).toEqual({ pass: true });
    expect(chartSeries(multi, ["bar", 3])).toEqual({
      pass: false,
      actual: 'the last chart is a bar chart with 2 series over 4 labels with title "Sales"',
    });
    expect(chartSeries(multi, ["line", 2])).toEqual({
      pass: false,
      actual: 'the last chart is a bar chart with 2 series over 4 labels with title "Sales"',
    });
    expect(chartSeries(single, ["any", 2])).toEqual({
      pass: false,
      actual: 'the last chart is a line chart of 3 values with title "Rain" (1 series)',
    });
    expect(chartSeries([...multi, ...single], ["bar", 2]).pass).toBe(false);
  });

  it("needs a chart on screen", () => {
    expect(chartSeries([], ["any", 1])).toEqual({ pass: false, actual: "no chart was drawn" });
    expect(chartSeries([...multi, chart("clear")], ["bar", 2])).toEqual({
      pass: false,
      actual: "the chart was cleared",
    });
  });

  it("rejects bad args", () => {
    expect(chartSeries(multi, ["pie", 1])).toEqual({
      pass: false,
      actual:
        'the check\'s args are not valid: chartSeries needs a kind ("bar", "line" or "any"), as in ["bar", 2]',
    });
    expect(chartSeries(multi, ["bar", 0]).actual).toContain("of 1 or more");
    expect(chartSeries(multi, ["bar", "2"]).actual).toContain("of 1 or more");
  });
});
