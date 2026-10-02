// @vitest-environment node
import { describe, expect, it } from "vitest";
import { helperCallPredicates } from "@/lib/checker/predicates";
import { simulateGrid } from "@/lib/checker/predicates/grid-has-pattern";
import { num, simulatePen, str, toPoint } from "@/lib/checker/predicates/pen-sim";
import { call, pen, sv } from "../fixtures/sandbox/fake-sandbox";

const p = helperCallPredicates;
const star = [1, 2, 3, 4, 5].flatMap(() => [pen("move", 40), pen("turn", 144)]);

describe("pen simulation", () => {
  it("tracks position, heading, pen state, colours and paths", () => {
    const d = simulatePen([
      pen("move", 10),
      pen("turn", 90),
      pen("move", 10),
      pen("penUp"),
      pen("goto", -5, 5),
      pen("penDown"),
      pen("color", "gold"),
      pen("width", 3),
      pen("circle", 4),
      pen("goto", 0, 0),
      pen("fill", "navy"),
      pen("unknownFn"),
    ]);
    expect(d.segments).toHaveLength(3);
    // The pen starts facing up and turn(90) turns clockwise, so the second line goes right.
    expect(d.segments[0]!.to).toEqual({ x: 0, y: 10 });
    expect(d.segments[1]!.to).toEqual({ x: 10, y: 10 });
    expect(d.segments[2]).toMatchObject({ color: "gold", width: 3 });
    expect(d.circles).toEqual([{ center: { x: -5, y: 5 }, radius: 4, color: "gold" }]);
    expect(d.colors).toEqual(["black", "gold"]); // fill() needs a path of three points
    const filled = simulatePen([
      pen("move", 10),
      pen("turn", 90),
      pen("move", 10),
      pen("fill", "navy"),
    ]);
    expect(filled.colors).toEqual(["black", "navy"]);
    expect(simulatePen([pen("penUp"), pen("circle", 5)]).circles).toEqual([]); // no circle with the pen up
    expect(d.paths).toHaveLength(2);
    expect(d.moves.filter((m) => !m.drawn)).toHaveLength(1);
  });

  it("reads numbers and strings from serialized args", () => {
    expect(num(sv("12"))).toBe(12);
    expect(num(sv("x"), 3)).toBe(3);
    expect(num(undefined, 1)).toBe(1);
    expect(num(sv(NaN))).toBeNaN();
    expect(str(sv(5))).toBe("5");
    expect(str(sv(null))).toBeUndefined();
    expect(str(undefined)).toBeUndefined();
    expect(toPoint([1, 2])).toEqual({ x: 1, y: 2 });
    expect(toPoint({ x: 1, y: 2 })).toEqual({ x: 1, y: 2 });
    expect(toPoint(["a", 2])).toBeUndefined();
    expect(simulatePen([pen("goto", "a", 1)]).segments).toHaveLength(0);
  });
});

describe("drawsClosedShape", () => {
  it("accepts a five-pointed star in either turning direction", () => {
    expect(p.drawsClosedShape!(star, [5]).pass).toBe(true);
    const mirrored = [1, 2, 3, 4, 5].flatMap(() => [pen("move", 40), pen("turn", -144)]);
    expect(p.drawsClosedShape!(mirrored, []).pass).toBe(true);
    // A stray line before the star does not hide the closed shape.
    expect(p.drawsClosedShape!([pen("goto", -170, 150), ...star], [5]).pass).toBe(true);
  });

  it("describes open, too-short and empty drawings", () => {
    expect(p.drawsClosedShape!(star.slice(0, 6), []).actual).toMatch(
      /^3 connected lines starting at \(0, 0\) and ending [\d.]+ steps away/,
    );
    const back = [pen("move", 10), pen("turn", 180), pen("move", 10)];
    expect(p.drawsClosedShape!(back, [3]).actual).toBe("a closed path with only 2 lines");
    expect(p.drawsClosedShape!([], []).actual).toBe("the pen did not draw any lines");
  });
});

describe("usesAtLeastNColors", () => {
  it("counts colours that drew something", () => {
    const calls = [
      pen("color", "gold"),
      pen("circle", 3),
      pen("color", "navy"),
      pen("color", "red"),
      pen("move", 5),
    ];
    expect(p.usesAtLeastNColors!(calls, [2]).pass).toBe(true);
    expect(p.usesAtLeastNColors!(calls, [3]).actual).toBe("2 colours in the drawing (gold, red)");
    expect(p.usesAtLeastNColors!([pen("color", "gold")], [1]).actual).toBe("nothing was drawn");
    expect(p.usesAtLeastNColors!([pen("move", 1)], []).actual).toBe(
      "1 colour in the drawing (black)",
    );
  });
});

describe("circlesAt", () => {
  const calls = [
    pen("penUp"),
    pen("goto", -100, 40),
    pen("penDown"),
    pen("circle", 6),
    pen("penUp"),
    pen("goto", 30, 60),
    pen("penDown"),
    pen("circle", 4),
  ];
  it("finds circles centred on each point, optionally with a radius", () => {
    expect(
      p.circlesAt!(calls, [
        [
          [-100, 40],
          [30, 60],
        ],
      ]).pass,
    ).toBe(true);
    expect(p.circlesAt!(calls, [[{ x: -100, y: 40 }], 6]).pass).toBe(true);
  });
  it("lists the circles drawn when one is missing or the wrong size", () => {
    expect(p.circlesAt!(calls, [[[0, 0]]]).actual).toBe(
      "2 circles at (-100, 40) radius 6, (30, 60) radius 4",
    );
    expect(p.circlesAt!(calls, [[[30, 60]], 6]).actual).toContain(
      "the circle at (30, 60) has a different size",
    );
    expect(p.circlesAt!([], [[[0, 0]]]).actual).toBe("no circles were drawn");
    const many = Array.from({ length: 8 }, (_, i) => [pen("goto", i, i), pen("circle", 1)]).flat();
    expect(p.circlesAt!(many, [[[50, 50]]]).actual).toContain("and 2 more");
  });
});

describe("linesConnect", () => {
  const calls = [
    pen("penUp"),
    pen("goto", 0, 0),
    pen("penDown"),
    pen("goto", 10, 0),
    pen("goto", 10, 10),
  ];
  it("accepts lines in either direction", () => {
    expect(
      p.linesConnect!(calls, [
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ]).pass,
    ).toBe(true);
    expect(
      p.linesConnect!(calls, [
        [
          [10, 10],
          [10, 0],
        ],
      ]).pass,
    ).toBe(true);
  });
  it("names the pair that is not joined", () => {
    expect(
      p.linesConnect!(calls, [
        [
          [10, 10],
          [0, 0],
        ],
      ]).actual,
    ).toBe(
      "no line joins (10, 10) and (0, 0); the lines that reach those points go from (0, 0) to (10, 0), (10, 0) to (10, 10)",
    );
    expect(
      p.linesConnect!(
        [],
        [
          [
            [0, 0],
            [1, 1],
          ],
        ],
      ).actual,
    ).toBe("the pen did not draw any lines");
    expect(p.linesConnect!(calls, [[[0, 0], "x"]]).actual).toContain("points 1 and 2");
    const many = Array.from({ length: 7 }, (_, i) => pen("goto", i, 1));
    expect(
      p.linesConnect!(many, [
        [
          [50, 50],
          [60, 60],
        ],
      ]).actual,
    ).toContain("none of the 7 lines drawn");
    const fan = [0, 1, 2, 3, 4, 5].flatMap((i) => [
      pen("penUp"),
      pen("goto", 0, 0),
      pen("penDown"),
      pen("goto", i, 9),
    ]);
    expect(
      p.linesConnect!(fan, [
        [
          [0, 0],
          [50, 50],
        ],
      ]).actual,
    ).toContain("and 2 more");
  });
});

describe("travelsWithPenUp", () => {
  it("passes only when the pen is lifted on the way to the point", () => {
    expect(p.travelsWithPenUp!([pen("penUp"), pen("goto", 5, 5)], [5, 5]).pass).toBe(true);
    expect(p.travelsWithPenUp!([pen("goto", 5, 5)], [5, 5]).actual).toBe(
      "the pen was down on the way to (5, 5), so it drew a line there",
    );
    expect(p.travelsWithPenUp!([pen("goto", 1, 1)], [5, 5]).actual).toBe(
      "the pen never went to (5, 5)",
    );
    expect(p.travelsWithPenUp!([], ["a"]).actual).toBe("the check needs a point [x, y]");
  });
});

describe("gridHasPattern", () => {
  const grid = (...calls: [string, ...unknown[]][]) =>
    calls.map(([fn, ...args]) => call("hoist/grid", fn, ...args));
  it("simulates setCell, clear and size", () => {
    const cells = simulateGrid(
      grid(
        ["setCell", 0, 0, "red"],
        ["setCell", 1, 0, "blue"],
        ["setCell", 1, 0, ""],
        ["getCell", 0, 0],
      ),
    );
    expect([...cells]).toEqual([["0,0", "red"]]);
    expect(simulateGrid(grid(["setCell", 0, 0, "red"], ["clear"])).size).toBe(0);
  });
  it("compares the final grid with a picture", () => {
    const checker = grid(
      ["setCell", 0, 0, "navy"],
      ["setCell", 2, 0, "navy"],
      ["setCell", 1, 1, "gold"],
    );
    expect(p.gridHasPattern!(checker, [["#.#", ".#."]]).pass).toBe(true);
    expect(p.gridHasPattern!(checker, [["n.n", ".g."], { n: "navy", g: "Gold" }]).pass).toBe(true);
    expect(p.gridHasPattern!(checker, [["###"]]).actual).toBe('row 0 of the grid is "#.#"');
    expect(p.gridHasPattern!(checker, [["g.n"], { n: "navy", g: "gold" }]).actual).toBe(
      'row 0 of the grid is "n.n" (cell 0 is navy)',
    );
    expect(p.gridHasPattern!(checker, [["...", "..."]]).pass).toBe(false);
  });
});
