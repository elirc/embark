import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyChartCall,
  chartScale,
  niceScale,
  normalizeData,
  readOptions,
  simulateChart,
} from "@/lib/helpers/chart-model";
import { ChartLayer, createChart } from "@/lib/helpers/chart";
import { cardModel, createCard, labelFor, textFor } from "@/lib/helpers/card";
import { setHelperEnv } from "@/lib/helpers/env";
import { resetHelpers } from "@/lib/helpers";
import { setRecordSink } from "@/lib/helpers/record";
import { fakeContext, recordCalls, stubCanvas } from "./helpers-fakes";

beforeEach(() => {
  resetHelpers();
  setHelperEnv({});
});

afterEach(() => {
  setRecordSink(null);
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("chart data", () => {
  it("accepts arrays, labelled objects and maps of label to value", () => {
    expect(normalizeData("bar()", [3, 5])).toEqual({ labels: ["1", "2"], values: [3, 5] });
    expect(
      normalizeData("bar()", [{ label: "a", value: 1 }, { name: "b", value: 2 }, { value: 3 }]),
    ).toEqual({
      labels: ["a", "b", ""],
      values: [1, 2, 3],
    });
    expect(normalizeData("bar()", { Mon: 3, Tue: 5 })).toEqual({
      labels: ["Mon", "Tue"],
      values: [3, 5],
    });
    expect(normalizeData("bar()", [1, 2, 3], { labels: ["x", "y"] })).toEqual({
      labels: ["x", "y", "3"],
      values: [1, 2, 3],
    });
  });

  it("rejects data it cannot draw", () => {
    expect(() => normalizeData("bar(data, options)", "1,2")).toThrow(
      'bar(data, options) needs an array of numbers (like [3, 5, 2]) or an object (like { Mon: 3, Tue: 5 }). It got the text "1,2".',
    );
    expect(() => normalizeData("bar()", [])).toThrow("needs at least one value");
    expect(() => normalizeData("bar()", new Array(201).fill(1))).toThrow("up to 200 values");
    expect(() => normalizeData("line()", { a: 1, b: "2" })).toThrow('Value 2 (b) is the text "2".');
    expect(() => readOptions("bar()", "red")).toThrow("takes options as an object");
    expect(readOptions("bar()", undefined)).toEqual({});
    expect(
      readOptions("bar()", {
        title: "T",
        color: "red",
        xLabel: "x",
        yLabel: "y",
        labels: [1],
        min: 0,
        max: Infinity,
        extra: 1,
      }),
    ).toEqual({ title: "T", color: "red", xLabel: "x", yLabel: "y", labels: ["1"], min: 0 });
  });

  it("computes nice axis scales", () => {
    expect(niceScale(0, 9)).toEqual({ min: 0, max: 10, step: 2, ticks: [0, 2, 4, 6, 8, 10] });
    expect(niceScale(-3, 12)).toMatchObject({ min: -5, max: 15, step: 5 });
    expect(niceScale(0, 0)).toMatchObject({ min: 0, max: 1 });
    expect(niceScale(4, 4)).toMatchObject({ min: 0, max: 4 });
    expect(niceScale(-4, -4)).toMatchObject({ min: -4, max: 0 });
    expect(niceScale(0, 1, 4).ticks).toEqual([0, 0.25, 0.5, 0.75, 1]);
    const bar = applyChartCall("bar", [[5, 7]])!;
    expect(chartScale(bar).min).toBe(0);
    const line = applyChartCall("line", [[5, 7]])!;
    expect(chartScale(line).min).toBe(5);
    expect(applyChartCall("pie", [[1]])).toBeNull();
    expect(
      simulateChart([
        { fn: "bar", args: [[1]] },
        { fn: "line", args: ["bad"] },
      ])?.type,
    ).toBe("bar");
    expect(simulateChart([])).toBeNull();
  });
});

describe("hoist/chart", () => {
  it("records calls and draws bars, lines, axes and labels", () => {
    const fake = stubCanvas();
    setHelperEnv({ mode: "canvas", document });
    const calls = recordCalls();
    const chart = createChart();
    chart.bar({ Mon: -2, Tue: 5 }, { title: "Rain", xLabel: "Day", yLabel: "mm", color: "teal" });
    expect(fake.calls).toContainEqual(["fillText", "Rain", expect.any(Number), 22]);
    expect(fake.calls).toContainEqual(["=fillStyle", "teal"]);
    expect(fake.names()).toContain("fillRect");
    expect(fake.calls).toContainEqual(["fillText", "Mon", expect.any(Number), expect.any(Number)]);
    expect(fake.names()).toContain("rotate");
    chart.line(Array.from({ length: 60 }, (_, i) => i * 1500));
    expect(fake.calls).toContainEqual([
      "fillText",
      "20,000",
      expect.any(Number),
      expect.any(Number),
    ]);
    chart.clear();
    expect(calls.map((c) => c[1])).toEqual(["bar", "line", "clear"]);
    expect(() => chart.bar("nope")).toThrow(TypeError);
    const layer = new ChartLayer();
    const own = fakeContext();
    layer.draw(own.ctx, 100, 100);
    expect(own.calls).toEqual([]);
  });
});

describe("hoist/card", () => {
  it("turns an object into a card model", () => {
    expect(labelFor("prepTime")).toBe("Prep time");
    expect(labelFor("total_cost")).toBe("Total cost");
    expect(textFor(true)).toBe("yes");
    expect(textFor(false)).toBe("no");
    expect(textFor(null)).toBe("—");
    expect(textFor(["a", 1, [2]])).toBe("a, 1, 2");
    expect(textFor({ a: 1 })).toBe('{"a":1}');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(textFor(circular)).toBe("[object Object]");
    expect(cardModel({ name: "Ada", image: "data:image/png;base64,AA", born: 1815 })).toEqual({
      title: "Ada",
      image: "data:image/png;base64,AA",
      fields: [["Born", "1815"]],
    });
    expect(cardModel({ title: "T", name: "kept", image: "https://x/y.png" })).toEqual({
      title: "T",
      fields: [["Name", "kept"]],
    });
    expect(() => cardModel([1])).toThrow("render(object) needs an object");
  });

  it("renders into the page in dom mode and the overlay in canvas mode", () => {
    setHelperEnv({ mode: "dom", document });
    const calls = recordCalls();
    const card = createCard();
    const el = card.render(
      { title: "Pancakes", serves: 4, image: "data:image/png;base64,AA" },
      { accent: "red" },
    )!;
    expect(el.parentElement).toBe(document.body);
    expect(el.querySelector("h2")!.textContent).toBe("Pancakes");
    expect(el.querySelector("img")!.getAttribute("alt")).toBe("Pancakes");
    expect([...el.querySelectorAll("dt")].map((d) => d.textContent)).toEqual(["Serves"]);
    expect(el.style.borderTop).toContain("red");
    document.body.innerHTML = '<div id="hoist-overlay"></div>';
    setHelperEnv({ mode: "canvas", document });
    const second = card.render({ plain: "x" })!;
    expect(second.parentElement!.id).toBe("hoist-overlay");
    expect(second.querySelector("h2")).toBeNull();
    card.clear();
    expect(document.querySelectorAll(".hoist-card")).toHaveLength(0);
    setHelperEnv({ mode: "console", document: null });
    expect(card.render({})).toBeNull();
    expect(calls.map((c) => c[1])).toEqual(["render", "render", "clear", "render"]);
    document.body.innerHTML = "";
    setHelperEnv({ mode: "canvas", document });
    expect(card.render({ a: 1 })!.parentElement).toBe(document.body);
  });
});
