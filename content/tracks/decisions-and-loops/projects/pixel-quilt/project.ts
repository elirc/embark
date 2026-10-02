import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the grid size locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 6 }];

/** The quilt is `SIDE` cells wide and tall (the starting file's `side`). */
const SIDE = 12;

/** Colours of the finished quilt, as letters for `gridHasPattern`. `#` means "any colour". */
const LEGEND = { N: "navy", L: "lightblue", R: "firebrick", G: "gold" };

/** One string per row, built from a rule that names the letter for each cell. */
const quilt = (letter: (x: number, y: number) => string): string[] =>
  Array.from({ length: SIDE }, (_, y) =>
    Array.from({ length: SIDE }, (_, x) => letter(x, y)).join(""),
  );

const last = SIDE - 1;
const onEdge = (x: number, y: number) => x === 0 || y === 0 || x === last || y === last;
const checks = (x: number, y: number) => ((x + y) % 2 === 0 ? "N" : "L");

const FIRST_ROW = ["N".repeat(SIDE)];
const ALL_NAVY = quilt(() => "N");
const STRIPES = quilt((_, y) => (y % 2 === 0 ? "N" : "L"));
const CHECKERBOARD = quilt(checks);
const BORDER = quilt((x, y) => (onEdge(x, y) ? "R" : checks(x, y)));
const ONE_DIAGONAL = quilt((x, y) => (onEdge(x, y) ? "R" : x === y ? "G" : "#"));
const FINISHED = quilt((x, y) =>
  onEdge(x, y) ? "R" : x === y || x + y === last ? "G" : checks(x, y),
);

/** A helperCalls check: the grid ends up looking like `rows`. */
const gridShows = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

export default defineProject({
  slug: "pixel-quilt",
  track: "decisions-and-loops",
  title: "Pixel quilt",
  pitch:
    "Sew a patchwork quilt out of coloured grid cells, without colouring a single cell by hand. You will start with one loop that colours one row, put a loop inside a loop to cover the whole quilt, then let conditions pick each cell's colour: stripes, a checkerboard, a red border and two gold diagonals that cross in the middle. Every task changes the pattern you see, and the finished quilt ends with your program counting its own gold cells.",
  minutes: 150,
  access: "free",
  concepts: [
    "for-loops",
    "nested-loops",
    "if-else",
    "remainder",
    "comparisons",
    "logical-operators",
    "counters",
  ],
  prerequisites: [
    "first-steps/calling-functions",
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/if-else",
    "decisions-and-loops/logical-operators",
    "decisions-and-loops/for-loops",
    "decisions-and-loops/nested-loops",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a patchwork quilt that loops and conditions colour for you.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "for loops, loops inside loops, the remainder operator and conditions.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished quilt and see the four rules that colour it.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "meet-the-grid",
      title: "Meet the grid",
      summary: "Colour a cell with setCell, and a whole row with a for loop.",
      kind: "concept",
      body: mdx("steps/04-meet-the-grid.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 6);\nsetCell(0, 0, "tomato");\nsetCell(5, 5, "tomato");\n\nfor (let x = 0; x < 6; x++) {\n  setCell(x, 3, "teal");\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "first-row",
      title: "The first row",
      summary: "Colour the whole top row with one for loop.",
      kind: "practice",
      body: mdx("steps/05-first-row.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "colour-the-top-row",
          text: 'Use a `for` loop that counts `x` from `0` up to `side`, and call `setCell(x, 0, "navy")` inside it.',
          checks: [
            gridShows(
              FIRST_ROW,
              "Every cell of the top row, from the left edge to the right edge, should be navy.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "for" },
              message: "Colour the row with a for loop, so one setCell line does all the work.",
            },
          ],
          hints: [
            "You need one setCell line, repeated once for every column.",
            "A [for loop](/reference/for-loop) has three parts: where the counter starts, the condition that keeps it going, and how it changes. Here x starts at 0 and keeps going while x is less than side. The Meet the grid step colours a row the same way.",
            'for (let x = _; x < ____; x++) {\n  setCell(x, _, "navy");\n}',
          ],
        },
      ],
      filesAfter: files("after/first-row"),
    },
    {
      id: "loops-inside-loops",
      title: "Loops inside loops",
      summary: "Put one loop inside another to visit every cell, row by row.",
      kind: "concept",
      body: mdx("steps/06-loops-inside-loops.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 6);\n\nfor (let y = 1; y < 4; y++) {\n  for (let x = 1; x < 5; x++) {\n    setCell(x, y, "orange");\n  }\n  console.log(`Row ${y} is done`);\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "fill-the-quilt",
      title: "Fill the quilt",
      summary: "Wrap your row loop in a second loop so every row is coloured.",
      kind: "practice",
      body: mdx("steps/07-fill-the-quilt.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "fill-every-cell",
          text: "Put your loop inside a second `for` loop that counts `y` from `0` up to `side`, and colour cell `(x, y)` instead of `(x, 0)`.",
          checks: [
            gridShows(
              ALL_NAVY,
              "Every cell of the quilt, in every row, should be navy, with no gaps.",
            ),
          ],
          hints: [
            "The inner loop already does one row. Repeat the whole loop once for every row, and use the row number in setCell.",
            "In [nested loops](/reference/nested-loop), the outer loop picks a row and the inner loop walks along it. The inner loop runs from start to finish every time the outer loop goes round once. See the Loops inside loops step.",
            'for (let y = _; y < ____; y++) {\n  for (let x = _; x < ____; x++) {\n    setCell(x, _, "navy");\n  }\n}',
          ],
        },
      ],
      filesAfter: files("after/fill-the-quilt"),
    },
    {
      id: "odd-and-even",
      title: "Odd and even",
      summary: "Tell odd from even with %, and choose between two colours with if and else.",
      kind: "concept",
      body: mdx("steps/08-odd-and-even.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 6);\n\nfor (let y = 0; y < 6; y++) {\n  for (let x = 0; x < 6; x++) {\n    if (x % 2 === 0) {\n      setCell(x, y, "seagreen");\n    } else {\n      setCell(x, y, "khaki");\n    }\n  }\n}\n\nconsole.log(4 % 2, 5 % 2, 7 % 3);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "stripes",
      title: "Stripes",
      summary: "Make every other row light blue.",
      kind: "practice",
      body: mdx("steps/09-stripes.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "striped-rows",
          text: 'Inside the inner loop, use `if` and `else` so rows with an even `y` are `"navy"` and rows with an odd `y` are `"lightblue"`.',
          checks: [
            gridShows(
              STRIPES,
              "The rows should take turns: navy on row 0 and every other even row, light blue on the odd rows in between.",
            ),
          ],
          hints: [
            "Only the row number decides the colour, so the condition only needs y.",
            "The [remainder](/reference/remainder) y % 2 is 0 when y is even and 1 when it is odd. Put the check in an if, with one setCell in the if block and another in the else block. The Odd and even step makes column stripes the same way.",
            'if (y % _ === _) {\n  setCell(x, y, "navy");\n} else {\n  setCell(x, y, "_________");\n}',
          ],
        },
      ],
      filesAfter: files("after/stripes"),
    },
    {
      id: "both-coordinates",
      title: "Both coordinates",
      summary: "Add x and y together to make patterns that run across rows and columns.",
      kind: "concept",
      body: mdx("steps/10-both-coordinates.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 6);\n\nfor (let y = 0; y < 6; y++) {\n  for (let x = 0; x < 6; x++) {\n    if ((x + y) % 3 === 0) {\n      setCell(x, y, "purple");\n    }\n  }\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "checkerboard",
      title: "Checkerboard",
      summary: "Turn the stripes into a checkerboard.",
      kind: "practice",
      body: mdx("steps/11-checkerboard.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "checker-the-cells",
          text: 'Change the condition so a cell is `"navy"` when `x + y` is even and `"lightblue"` when it is odd.',
          checks: [
            gridShows(
              CHECKERBOARD,
              "Navy and light blue should alternate along every row and down every column, with navy in the top-left corner.",
            ),
          ],
          hints: [
            "Keep the if and else. Only the condition changes.",
            "Next to each other, x + y goes up by one, so it flips between even and odd. Moving down a row flips it too. Work out x + y in round brackets before you take % 2, because of [operator precedence](/reference/operator-precedence), as the Both coordinates step does.",
            "if ((_ + _) % 2 === 0) {",
          ],
        },
      ],
      filesAfter: files("after/checkerboard"),
    },
    {
      id: "the-edges",
      title: "The edges",
      summary: "Find the edge cells with || and the last index, and test them first with else if.",
      kind: "concept",
      body: mdx("steps/12-the-edges.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nconst width = 7;\nsize(width, width);\n\nfor (let y = 0; y < width; y++) {\n  for (let x = 0; x < width; x++) {\n    if (y === 0 || y === width - 1) {\n      setCell(x, y, "slategray");\n    } else if (x === 3) {\n      setCell(x, y, "orange");\n    } else {\n      setCell(x, y, "linen");\n    }\n  }\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "border",
      title: "A border",
      summary: "Give the quilt a red border all the way round.",
      kind: "practice",
      body: mdx("steps/13-border.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "red-border",
          text: 'Test for an edge cell first: if `x` or `y` is `0` or `side - 1`, colour the cell `"firebrick"`; otherwise keep the checkerboard with `else if` and `else`.',
          checks: [
            gridShows(
              BORDER,
              "The outer ring of cells should be firebrick on all four sides, with the checkerboard still filling the inside.",
            ),
          ],
          hints: [
            "There are four edges, so the border test has four comparisons joined together.",
            "The [logical operator](/reference/logical-operator) || (or) is true when at least one side is true. The last column and the last row are numbered side - 1, because counting starts at 0. Put the border test first, then turn the old if into else if, as in The edges step.",
            'if (x === _ || y === _ || x === ________ || y === ________) {\n  setCell(x, y, "firebrick");\n} else if ((x + y) % 2 === 0) {',
          ],
        },
      ],
      filesAfter: files("after/border"),
    },
    {
      id: "lines-across",
      title: "Lines across",
      summary: "Find the cells on a diagonal: where x equals y, and where x + y is fixed.",
      kind: "concept",
      body: mdx("steps/14-lines-across.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(7, 7);\n\nfor (let y = 0; y < 7; y++) {\n  for (let x = 0; x < 7; x++) {\n    if (x === y) {\n      setCell(x, y, "crimson");\n    } else if (x + y === 6) {\n      setCell(x, y, "royalblue");\n    }\n  }\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "add-the-diagonals",
      title: "Two diagonals",
      summary: "Cross the quilt with two gold diagonals inside the border.",
      kind: "practice",
      body: mdx("steps/15-add-the-diagonals.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "first-diagonal",
          text: 'Add an `else if` after the border test that colours a cell `"gold"` when `x` equals `y`.',
          checks: [
            gridShows(
              ONE_DIAGONAL,
              "Inside the border, the cells from the top-left corner to the bottom-right corner should be gold.",
            ),
          ],
          hints: [
            "The new test goes between the border test and the checkerboard test.",
            "On the diagonal from top-left to bottom-right, the column and the row are the same number: (1, 1), (2, 2), (3, 3). Compare them with [strict equality](/reference/strict-equality), ===. The order of else if matters: the first test that is true wins, as the Lines across step shows.",
            '} else if (x === _) {\n  setCell(x, y, "____");\n} else if ((x + y) % 2 === 0) {',
          ],
        },
        {
          id: "second-diagonal",
          text: "Extend the gold test with `||` so the other diagonal, where `x + y` equals `side - 1`, is gold too.",
          checks: [
            gridShows(
              FINISHED,
              "Two gold diagonals should cross in the middle of the quilt, from corner to corner inside the border.",
            ),
          ],
          hints: [
            "One more comparison, joined to the one you just wrote.",
            "On the diagonal from top-right to bottom-left, x goes up by one as y goes down by one, so x + y stays the same: the number of the last column. Join both tests into one [condition](/reference/condition) with ||. See the Lines across step.",
            "} else if (x === y || x + y === ____ - _) {",
          ],
        },
      ],
      filesAfter: files("after/add-the-diagonals"),
    },
    {
      id: "counting-as-you-go",
      title: "Counting as you go",
      summary: "Keep a running count in a let variable while a loop runs.",
      kind: "concept",
      body: mdx("steps/16-counting-as-you-go.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(5, 5);\nlet below = 0;\n\nfor (let y = 0; y < 5; y++) {\n  for (let x = 0; x < 5; x++) {\n    if (y > x) {\n      setCell(x, y, "teal");\n      below++;\n    }\n  }\n}\n\nconsole.log(`Cells below the diagonal: ${below}`);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "count-the-gold",
      title: "Count the gold",
      summary: "Count the gold cells while the quilt is coloured, and print the total.",
      kind: "practice",
      body: mdx("steps/17-count-the-gold.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "count-gold-cells",
          text: "Declare `let goldCells = 0;` before the loops, add one to it every time a cell turns gold, and after the loops print `Gold cells: ` followed by the count.",
          checks: [
            {
              type: "value",
              name: "goldCells",
              expected: 20,
              message: "`goldCells` should end up as the number of gold cells on the quilt.",
            },
            {
              type: "output",
              mode: "equals",
              expected: "Gold cells: 20",
              message:
                "The console should show one line: the words Gold cells, a colon, a space and the count.",
            },
            gridShows(FINISHED, "The quilt itself should look the same as before."),
          ],
          hints: [
            "The count goes up in the same block that colours a cell gold.",
            "Declare the counter with let, because it changes, and before the loops, so it is not reset to 0 on every pass. Add one with goldCells++, the [increment](/reference/increment) operator. Print it once, after both loops have finished. See the Counting as you go step.",
            "let goldCells = _;\n// ... inside the gold block:\ngoldCells__;\n// ... after the loops:\nconsole.log(`Gold cells: ${_________}`);",
          ],
        },
      ],
      filesAfter: files("after/count-the-gold"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Loops, nested loops and conditions, stitched into one quilt.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your quilt further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Change `side` to 16 and check that every rule still works without touching anything else.",
    "Add a second ring of colour just inside the border, where x or y is 1 or side - 2.",
    "Leave a hole in the middle of the quilt: use continue to skip the cells where x and y are both 5 or 6, and print how many cells were skipped.",
  ],
});
