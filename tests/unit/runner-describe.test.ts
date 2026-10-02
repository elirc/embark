// @vitest-environment node
import { describe, expect, it } from "vitest";
import { colorName, describeCanvas, describePen } from "@/lib/runner/describe";
import { serialize } from "@/lib/runner/serialize";
import type { HelperCall } from "@/lib/runner/types";

type Call = [helper: string, fn: string, ...args: unknown[]];
const calls = (...list: Call[]): HelperCall[] =>
  list.map(([helper, fn, ...args], i) => ({
    helper,
    fn,
    args: args.map((a) => serialize(a)),
    at: i,
  }));
const pen = (...list: [string, ...unknown[]][]) =>
  calls(...list.map(([fn, ...args]) => ["hoist/pen", fn, ...args] as Call));
const repeat = <T>(n: number, items: T[]): T[] => Array.from({ length: n }, () => items).flat();

describe("canvas description", () => {
  it("describes a square", () => {
    expect(
      describeCanvas(
        pen(
          ["color", "blue"],
          ...repeat(4, [
            ["move", 100],
            ["turn", 90],
          ] as [string, number][]),
        ),
      ),
    ).toBe("Pen drew 4 lines forming a square, 100 px per side, in blue.");
  });

  it("merges collinear moves and recognises rectangles, triangles and polygons", () => {
    expect(
      describeCanvas(
        pen(
          ...repeat(4, [
            ["move", 50],
            ["move", 50],
            ["turn", 90],
          ] as [string, number][]),
        ),
      ),
    ).toBe("Pen drew 4 lines forming a square, 100 px per side, in black.");
    expect(
      describeCanvas(
        pen(
          ["move", 40],
          ["turn", 90],
          ["move", 80],
          ["turn", 90],
          ["move", 40],
          ["turn", 90],
          ["move", 80],
        ),
      ),
    ).toBe("Pen drew 4 lines forming a rectangle, 40 × 80 px, in black.");
    expect(
      describeCanvas(
        pen(
          ...repeat(3, [
            ["move", 60],
            ["turn", 120],
          ] as [string, number][]),
        ),
      ),
    ).toBe("Pen drew 3 lines forming an equilateral triangle, 60 px per side, in black.");
    expect(
      describeCanvas(
        pen(
          ...repeat(5, [
            ["move", 30],
            ["turn", -72],
          ] as [string, number][]),
        ),
      ),
    ).toBe("Pen drew 5 lines forming a regular pentagon, 30 px per side, in black.");
    expect(
      describeCanvas(
        pen(
          ...repeat(9, [
            ["move", 10],
            ["turn", 40],
          ] as [string, number][]),
        ),
      ),
    ).toBe("Pen drew 9 lines forming a regular 9-sided shape, 10 px per side, in black.");
    expect(describeCanvas(pen(["goto", 30, 0], ["goto", 0, 40], ["goto", 0, 0]))).toBe(
      "Pen drew 3 lines forming a triangle, sides 30, 50, 40 px, in black.",
    );
    expect(
      describeCanvas(pen(["goto", 10, 0], ["goto", 10, 10], ["goto", 30, 10], ["goto", 0, 0])),
    ).toBe("Pen drew 4 lines forming a closed shape with 4 sides, in black.");
  });

  it("describes lines, paths, circles, fills and several shapes", () => {
    expect(describeCanvas(pen(["color", "#f00"], ["move", 75]))).toBe(
      "Pen drew a line, 75 px long, in red.",
    );
    expect(describeCanvas(pen(["move", 10], ["turn", 90], ["move", 20.25]))).toBe(
      "Pen drew a path of 2 lines, 30.3 px in total, in black.",
    );
    expect(describeCanvas(pen(["color", "green"], ["circle", 40]))).toBe(
      "Pen drew a circle, radius 40 px, in green.",
    );
    const scene = pen(
      ["color", "red"],
      ...repeat(4, [
        ["move", 20],
        ["turn", 90],
      ] as [string, number][]),
      ["fill", "gold"],
      ["penUp"],
      ["goto", 100, 100],
      ["penDown"],
      ["color", "blue"],
      ["move", 30],
      ["circle", 5],
      ["position"],
    );
    expect(describeCanvas(scene)).toBe(
      "Pen drew 5 lines and 1 circle: a square (20 px per side, red), a line (30 px long, blue) and a circle (radius 5 px, blue). 1 shape is filled with gold.",
    );
    expect(describeCanvas(pen(["penUp"], ["move", 50]))).toBe("The pen moved but drew nothing.");
    expect(describePen([])).toBeNull();
  });

  it("lists at most six shapes", () => {
    const many = pen(
      ...Array.from(
        { length: 8 },
        (_, i) =>
          [["penUp"], ["goto", i * 50, 0], ["penDown"], ["move", 10]] as [string, ...unknown[]][],
      ).flat(),
    );
    expect(describeCanvas(many)).toMatch(
      /^Pen drew 8 lines: (a line \(10 px long, black\), ){5}a line \(10 px long, black\) and 2 more\.$/,
    );
  });

  it("describes grids, charts and cards", () => {
    const grid = calls(
      ["hoist/grid", "size", 3, 2],
      ["hoist/grid", "setCell", 0, 0, "red"],
      ["hoist/grid", "setCell", 1, 0, "red"],
      ["hoist/grid", "setCell", 2, 1, "#00f"],
      ["hoist/grid", "getCell", 0, 0],
    );
    expect(describeCanvas(grid)).toBe("Grid of 3 × 2 cells with 3 coloured: 2 red and 1 blue.");
    expect(
      describeCanvas(calls(["hoist/grid", "setCell", 0, 0, "red"], ["hoist/grid", "clear"])),
    ).toBe("Grid of 10 × 10 cells, all empty.");
    expect(describeCanvas(calls(["hoist/chart", "line", [1, 2.5, 3]]))).toBe(
      "Line chart with 3 points: 1 1, 2 2.5, 3 3 (lowest 1, highest 3).",
    );
    expect(
      describeCanvas(calls(["hoist/chart", "bar", Array.from({ length: 10 }, (_, i) => i)])),
    ).toBe(
      "Bar chart with 10 bars: 1 0, 2 1, 3 2, 4 3, 5 4, 6 5, 7 6, 8 7, … (lowest 0, highest 9).",
    );
    expect(describeCanvas(calls(["hoist/chart", "bar", [1]], ["hoist/chart", "clear"]))).toBe(
      "The chart is empty.",
    );
    expect(
      describeCanvas(
        calls(
          ["hoist/card", "render", { name: "Ada", born: 1815 }],
          ["hoist/card", "render", { a: 1 }],
        ),
      ),
    ).toBe('Shows a card "Ada" with 1 field and a card with 1 field.');
    expect(describeCanvas(calls(["hoist/card", "render", { a: 1 }], ["hoist/card", "clear"]))).toBe(
      "The canvas is empty.",
    );
    expect(describeCanvas([])).toBe("The canvas is empty.");
  });

  it("names colours", () => {
    expect(colorName("#FFD700")).toBe("gold");
    expect(colorName("#0f0")).toBe("lime");
    expect(colorName(" teal ")).toBe("teal");
    expect(colorName("#123456")).toBe("#123456");
  });
});

describe("README examples (lib/helpers/README.md)", () => {
  it("describe as documented", () => {
    const square = repeat(4, [
      ["move", 100],
      ["turn", 90],
    ] as [string, number][]);
    expect(
      describeCanvas(
        pen(
          ["color", "blue"],
          ["width", 3],
          ...square,
          ["fill", "lightblue"],
          ["penUp"],
          ["goto", -120, 80],
          ["penDown"],
          ["color", "gold"],
          ["circle", 30],
        ),
      ),
    ).toBe(
      "Pen drew 4 lines and 1 circle: a square (100 px per side, blue) and a circle (radius 30 px, gold). 1 shape is filled with lightblue.",
    );
    const cells: Call[] = [["hoist/grid", "size", 8, 8]];
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        if ((x + y) % 2 === 0) cells.push(["hoist/grid", "setCell", x, y, "black"]);
    expect(describeCanvas(calls(...cells))).toBe("Grid of 8 × 8 cells with 32 coloured: 32 black.");
    expect(
      describeCanvas(
        calls([
          "hoist/chart",
          "bar",
          { Mon: 3, Tue: 12, Wed: 0, Thu: 7, Fri: 4 },
          { title: "Rainfall (mm)", color: "#2f6fdf" },
        ]),
      ),
    ).toBe(
      'Bar chart "Rainfall (mm)" with 5 bars: Mon 3, Tue 12, Wed 0, Thu 7, Fri 4 (lowest 0, highest 12).',
    );
  });
});
