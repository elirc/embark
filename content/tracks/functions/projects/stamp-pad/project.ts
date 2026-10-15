import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the grid size locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 6 }];

/** Colours of the picture, as letters for `gridHasPattern`. Any other letter means "any colour". */
const LEGEND = {
  S: "lightblue",
  G: "seagreen",
  H: "peru",
  D: "saddlebrown",
  W: "lightyellow",
  F: "white",
  P: "tomato",
  Y: "gold",
  O: "orchid",
  K: "darkgreen",
  R: "firebrick",
};

const SIDE = 16;

/**
 * The picture after each stage, worked out the same way the learner's stamps draw it.
 * Stage 1: sky and grass; 2: house and door; 3: windows; 4: fence; 5: flowers; 6: flowers in
 * three colours; 7: roof; 8: sun.
 */
function picture(stage: number): string[] {
  const g = Array.from({ length: SIDE }, () => Array<string>(SIDE).fill("."));
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && x < SIDE && y >= 0 && y < SIDE) g[y]![x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) set(col, row, c);
  };
  const centerX = (w: number) => (SIDE - w) / 2;

  rect(0, 0, SIDE, 11, "S");
  rect(0, 11, SIDE, 5, "G");
  if (stage >= 2) {
    rect(centerX(6), 7, 6, 4, "H");
    rect(centerX(2), 9, 2, 2, "D");
  }
  if (stage >= 3) {
    set(6, 8, "W");
    set(SIDE - 6 - 1, 8, "W");
  }
  if (stage >= 4) for (const x of [0, 2, 4, 11, 13, 15]) set(x, 10, "F");
  if (stage >= 5) {
    const petals = stage >= 6 ? ["P", "Y", "O"] : ["P"];
    let n = 0;
    for (let x = 1; x < SIDE; x += 3) {
      set(x, 13, petals[n % petals.length]!);
      set(x, 14, "K");
      n++;
    }
  }
  if (stage >= 7) {
    let [x, y, w] = [centerX(8), 6, 8];
    while (w > 0) {
      rect(x, y, w, 1, "R");
      [x, y, w] = [x + 1, y - 1, w - 2];
    }
  }
  if (stage >= 8) {
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) if ((x - 13) ** 2 + (y - 2) ** 2 <= 4) set(x, y, "Y");
  }
  return g.map((row) => row.join(""));
}

/** `rows` with every letter not in `keep` replaced by `#` (any colour). */
const only = (rows: string[], keep: string) =>
  rows.map((row) => row.replace(/[A-Z]/g, (c) => (keep.includes(c) ? c : "#")));

/** A helperCalls check: the grid ends up looking like `rows`. */
const gridShows = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

/** A call check: calling `fn` with `args` returns `expected`. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

export default defineProject({
  slug: "stamp-pad",
  track: "functions",
  title: "Stamp pad",
  pitch:
    "Make a picture of a cottage in a garden on a 16 by 16 grid, where every shape comes from a stamp: a function that colours a shape of cells wherever you put it. You will write a rectangle stamp with parameters, a function that returns the place to centre a shape, an arrow function with a default that mirrors a window, a fence stamp that takes any number of posts, a stamp that repeats another stamp you pass to it, a closure that hands out petal colours in turn, a roof that draws itself with recursion and a pure function that decides which cells belong to the sun.",
  minutes: 180,
  access: "pro",
  concepts: [
    "function-declarations",
    "parameters",
    "return-values",
    "arrow-functions",
    "default-parameters",
    "rest-parameters",
    "callbacks",
    "closures",
    "recursion",
    "pure-functions",
  ],
  prerequisites: [
    "decisions-and-loops/nested-loops",
    "functions/declaring-and-calling",
    "functions/parameters-and-return",
    "functions/scope",
    "functions/function-expressions-and-arrows",
    "functions/default-and-rest-parameters",
    "functions/callbacks",
    "functions/closures",
    "functions/recursion",
    "functions/pure-functions",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a grid picture built from stamps you write yourself.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Every kind of function from the Functions track, each with a job in the picture.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished picture and match each part to its stamp.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "a-stamp-is-a-function",
      title: "A stamp is a function",
      summary: "Wrap the code for a shape in a function with parameters, and call it anywhere.",
      kind: "concept",
      body: mdx("steps/04-a-stamp-is-a-function.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\n\nfunction plus(x, y, color) {\n  setCell(x, y, color);\n  setCell(x - 1, y, color);\n  setCell(x + 1, y, color);\n  setCell(x, y - 1, color);\n  setCell(x, y + 1, color);\n}\n\nplus(2, 2, "teal");\nplus(5, 5, "orange");\nplus(5, 1, "purple");\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "sky-and-grass",
      title: "Sky and grass",
      summary: "Write a rectangle stamp and use it twice to paint the background.",
      kind: "practice",
      body: mdx("steps/05-sky-and-grass.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "rectangle-stamp",
          text: 'Declare `rect(x, y, w, h, color)`, which colours a block `w` cells wide and `h` cells tall with its top-left corner at `(x, y)`. Then stamp the sky with `rect(0, 0, side, 11, "lightblue")` and the grass with `rect(0, 11, side, 5, "seagreen")`.',
          checks: [
            gridShows(
              picture(1),
              "The top 11 rows of the grid should be light blue and the 5 rows below them sea green, with no gaps.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "rect", minCount: 2 },
              message: "Paint the sky and the grass with two calls to your rect stamp.",
            },
          ],
          hints: [
            "Inside `rect`, a loop over the rows holds a loop over the columns, and the inner loop calls `setCell`.",
            "A [function declaration](/reference/function-declaration) names a block of code. Its [parameters](/reference/parameter) take the values of the arguments in each call, so one `rect` can paint any block. The rows go from `y` up to, not including, `y + h`. See the A stamp is a function step.",
            "function rect(x, y, w, h, color) {\n  for (let row = _; row < _ + _; row++) {\n    for (let col = _; col < _ + _; col++) {\n      setCell(___, ___, _____);\n    }\n  }\n}",
          ],
        },
      ],
      filesAfter: files("after/sky-and-grass"),
    },
    {
      id: "functions-that-answer",
      title: "Functions that answer",
      summary: "Hand a value back to the caller with return, and use the answer as an argument.",
      kind: "concept",
      body: mdx("steps/06-functions-that-answer.mdx"),
      example: {
        files: {
          "main.js":
            "const width = 20;\n\nfunction leftover(used) {\n  return width - used;\n}\n\nfunction startFor(used) {\n  return leftover(used) / 2;\n}\n\nconsole.log(leftover(8));\nconsole.log(startFor(8));\nconsole.log(startFor(20));\n",
        },
        mode: "console",
      },
    },
    {
      id: "the-house",
      title: "The house",
      summary: "Write centerX and use it to stand the house and its door in the middle.",
      kind: "practice",
      body: mdx("steps/07-the-house.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "centre-the-house",
          text: 'Declare `centerX(w)` that returns the `x` where a shape `w` cells wide must start to sit in the middle of the grid. Then stamp the house with `rect(centerX(6), 7, 6, 4, "peru")` and the door with `rect(centerX(2), 9, 2, 2, "saddlebrown")`.',
          checks: [
            call(
              "centerX",
              [6],
              5,
              "`centerX(6)` should return 5: a shape 6 wide leaves 10 free cells, 5 on each side.",
            ),
            call(
              "centerX",
              [2],
              7,
              "`centerX(2)` should return 7, so a shape 2 wide sits in the middle.",
            ),
            call(
              "centerX",
              [16],
              0,
              "`centerX(side)` should return 0, because a shape as wide as the grid starts at the left edge.",
            ),
            gridShows(
              picture(2),
              "A peru house 6 wide and 4 tall should stand in the middle of the grid, on the grass, with a saddlebrown door 2 wide in the middle of its bottom.",
            ),
          ],
          hints: [
            "Work out how many cells are left over when the shape is placed, then split them between the two sides.",
            "`return` hands a [return value](/reference/return-value) back to the caller, and the call is replaced by it, so `rect(centerX(6), ...)` passes the answer straight on. Read `side` inside the function. See the Functions that answer step.",
            "function centerX(w) {\n  return (____ - _) / 2;\n}",
          ],
        },
      ],
      filesAfter: files("after/the-house"),
    },
    {
      id: "arrows-defaults-and-rest",
      title: "Arrows, defaults and rest",
      summary:
        "Write a short function as an arrow, give a parameter a default, and accept any number of arguments.",
      kind: "concept",
      body: mdx("steps/08-arrows-defaults-and-rest.mdx"),
      example: {
        files: {
          "main.js":
            'const twice = (n) => n * 2;\nconst greet = (name, greeting = "Hello") => `${greeting}, ${name}!`;\n\nconsole.log(twice(21));\nconsole.log(greet("Ada"));\nconsole.log(greet("Ada", "Welcome"));\n\nfunction listAll(title, ...items) {\n  for (let i = 0; i < items.length; i++) {\n    console.log(`${title} ${i + 1}: ${items[i]}`);\n  }\n}\n\nlistAll("Tool", "hammer", "saw", "file");\n',
        },
        mode: "console",
      },
    },
    {
      id: "windows-and-fence",
      title: "Windows and fence",
      summary:
        "Mirror a window with an arrow function, then plant fence posts with a rest parameter.",
      kind: "practice",
      body: mdx("steps/09-windows-and-fence.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "mirror-the-window",
          text: 'Declare the arrow function `mirror` with parameters `x` and `w`, where `w` defaults to `1`, returning `side - x - w`. Then stamp a `"lightyellow"` window one cell big at `(6, 8)` and another at `(mirror(6), 8)`.',
          checks: [
            call(
              "mirror",
              [6],
              9,
              "`mirror(6)` should return 9, the cell that matches 6 on the other side.",
            ),
            call(
              "mirror",
              [0, 3],
              13,
              "`mirror(0, 3)` should return 13: a shape 3 wide at the left edge mirrors to the right edge.",
            ),
            call(
              "mirror",
              [9],
              6,
              "`mirror(9)` should return 6: mirroring works in both directions.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "mirror", kind: "arrow" },
              message: "Write `mirror` as an arrow function: `const mirror = (...) => ...`.",
            },
            gridShows(
              only(picture(4), "WHD"),
              "Two light yellow windows should sit in the house, one on each side of the door, one row above it.",
            ),
          ],
          hints: [
            "An arrow function whose body is one expression returns that expression without the word `return`.",
            "An [arrow function](/reference/arrow-function) is written `const name = (params) => expression;`. A [default parameter](/reference/default-parameter) is `w = 1` in the brackets: it is used when the call leaves `w` out. See the Arrows, defaults and rest step.",
            'const mirror = (x, w = _) => ____ - _ - _;\n\nrect(6, 8, 1, 1, "lightyellow");\nrect(mirror(_), 8, 1, 1, "lightyellow");',
          ],
        },
        {
          id: "fence-posts",
          text: 'Declare `dots(color, y, ...xs)`, which colours cell `(x, y)` for every `x` in `xs`. Then plant white fence posts with `dots("white", 10, 0, 2, 4, 11, 13, 15)`.',
          checks: [
            gridShows(
              picture(4),
              "Six white fence posts should stand in the bottom row of the sky, three on each side of the house.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "..." },
              message:
                "Collect the x positions with a rest parameter, `...xs`, as the last parameter.",
            },
          ],
          hints: [
            "Inside `dots`, loop over `xs` with an index, from 0 up to `xs.length`.",
            "A [rest parameter](/reference/rest-parameter) gathers every argument that is left into one list. `xs.length` is how many there are, and `xs[i]` is the one at position `i`.",
            "function dots(color, y, ...xs) {\n  for (let i = 0; i < __.______; i++) {\n    setCell(_____, _, _____);\n  }\n}",
          ],
        },
      ],
      filesAfter: files("after/windows-and-fence"),
    },
    {
      id: "passing-a-stamp",
      title: "Passing a stamp",
      summary: "Pass a function to another function, and let it decide when to call it.",
      kind: "concept",
      body: mdx("steps/10-passing-a-stamp.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 4);\n\nfunction everyOther(stamp) {\n  for (let x = 0; x < 10; x += 2) {\n    stamp(x);\n  }\n}\n\nconst redDot = (x) => setCell(x, 1, "crimson");\nconst blueBar = (x) => {\n  setCell(x, 2, "royalblue");\n  setCell(x, 3, "royalblue");\n};\n\neveryOther(redDot);\neveryOther(blueBar);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "flower-bed",
      title: "Flower bed",
      summary: "Write a stamp that repeats any stamp across the grid, and plant a row of flowers.",
      kind: "practice",
      body: mdx("steps/11-flower-bed.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "repeat-a-stamp",
          text: 'Declare `repeatAcross(start, step, stamp)`, which calls `stamp(x)` for `x` from `start`, adding `step` each time, while `x < side`. Write the arrow stamp `flower(x)` that colours `(x, 13)` `"tomato"` and `(x, 14)` `"darkgreen"`, and plant the bed with `repeatAcross(1, 3, flower)`.',
          checks: [
            gridShows(
              picture(5),
              "Five flowers should grow in the grass, three cells apart from x = 1: a tomato head in row 13 above a dark green stem in row 14.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "stamp" },
              message:
                "`repeatAcross` should call the stamp it was given, `stamp(x)`, instead of drawing a flower itself.",
            },
          ],
          hints: [
            "Pass `flower` without brackets: you are handing over the function, not calling it.",
            "A [callback](/reference/callback) is a function passed to another function, which calls it when it needs to. `repeatAcross` is a [higher-order function](/reference/higher-order-function): it does not know what it stamps, only where. See the Passing a stamp step.",
            'function repeatAcross(start, step, stamp) {\n  for (let x = _____; x < ____; x += ____) {\n    _____(x);\n  }\n}\n\nconst flower = (x) => {\n  setCell(x, __, "______");\n  setCell(x, __, "_________");\n};',
          ],
        },
      ],
      filesAfter: files("after/flower-bed"),
    },
    {
      id: "functions-that-remember",
      title: "Functions that remember",
      summary: "A function made inside another function keeps the variables it was born with.",
      kind: "concept",
      body: mdx("steps/12-functions-that-remember.mdx"),
      example: {
        files: {
          "main.js":
            'function makeTicket(prefix) {\n  let number = 0;\n  return () => {\n    number++;\n    return `${prefix}-${number}`;\n  };\n}\n\nconst bakery = makeTicket("B");\nconst post = makeTicket("P");\n\nconsole.log(bakery());\nconsole.log(bakery());\nconsole.log(post());\nconsole.log(bakery());\n',
        },
        mode: "console",
      },
    },
    {
      id: "many-colours",
      title: "Many colours",
      summary: "Hand out petal colours in turn with a closure.",
      kind: "practice",
      body: mdx("steps/13-many-colours.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "cycle-the-petals",
          text: 'Declare `makeCycle(...colors)`, which returns a function that gives back the next colour in the list each time it is called, starting again after the last. Make `const nextPetal = makeCycle("tomato", "gold", "orchid");` and use `nextPetal()` for each flower\'s head.',
          checks: [
            gridShows(
              picture(6),
              "The flower heads should take the three colours in turn from the left: tomato, gold, orchid, then tomato and gold again.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "makeCycle" },
              message: "Make the petal colours with a call to `makeCycle`.",
            },
          ],
          hints: [
            "`makeCycle` keeps a count in a `let` variable and returns an arrow function that reads it, adds one to it and returns a colour.",
            "A [closure](/reference/closure) is a function that keeps the variables of the function it was made in, even after that function has finished. `count % colors.length` goes 0, 1, 2, 0, 1, 2 as `count` grows. See the Functions that remember step.",
            "function makeCycle(...colors) {\n  let count = _;\n  return () => {\n    const color = colors[_____ % ______.______];\n    count++;\n    return _____;\n  };\n}",
          ],
        },
      ],
      filesAfter: files("after/many-colours"),
    },
    {
      id: "a-function-that-calls-itself",
      title: "A function that calls itself",
      summary: "Solve a shape by doing one small part and handing the rest to a smaller call.",
      kind: "concept",
      body: mdx("steps/14-a-function-that-calls-itself.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\n\nfunction steps(x, y, count) {\n  if (count === 0) {\n    return;\n  }\n  setCell(x, y, "slateblue");\n  steps(x + 1, y - 1, count - 1);\n}\n\nsteps(0, 7, 8);\nsteps(0, 4, 3);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-roof",
      title: "The roof",
      summary: "Draw a stepped roof with a function that calls itself.",
      kind: "practice",
      body: mdx("steps/15-the-roof.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "recursive-roof",
          text: 'Declare `roof(x, y, w, color)`: if `w` is `0` or less it returns at once; otherwise it stamps a row `w` cells wide at `(x, y)` and calls `roof(x + 1, y - 1, w - 2, color)`. Then add `roof(centerX(8), 6, 8, "firebrick")`.',
          checks: [
            gridShows(
              picture(7),
              "A firebrick roof should sit on the house: 8 cells wide in row 6, then 6, 4 and 2 cells wide in the rows above, each row centred on the one below.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "recursiveCall", name: "roof" },
              message: "`roof` should call itself to draw the narrower rows above.",
            },
          ],
          hints: [
            "Two parts: the stop test at the top, then one row and one smaller call.",
            "[Recursion](/reference/recursion) needs a [base case](/reference/base-case) that stops it, here a width of 0 or less, and a call that moves towards it, here 2 narrower. See the A function that calls itself step.",
            "function roof(x, y, w, color) {\n  if (w <= _) {\n    return;\n  }\n  rect(x, y, w, _, color);\n  roof(x + _, y - _, w - _, color);\n}",
          ],
        },
      ],
      filesAfter: files("after/the-roof"),
    },
    {
      id: "pure-functions",
      title: "Pure functions",
      summary: "Keep the deciding apart from the drawing: a function that only answers.",
      kind: "concept",
      body: mdx("steps/16-pure-functions.mdx"),
      example: {
        files: {
          "main.js":
            "function inBox(x, y, left, top, right, bottom) {\n  return x >= left && x <= right && y >= top && y <= bottom;\n}\n\nconsole.log(inBox(2, 3, 0, 0, 4, 4));\nconsole.log(inBox(5, 3, 0, 0, 4, 4));\nconsole.log(inBox(2, 3, 0, 0, 4, 4));\n",
        },
        mode: "console",
      },
    },
    {
      id: "the-sun",
      title: "The sun",
      summary:
        "Write a pure test for points inside a circle, and a stamp that uses it to draw the sun.",
      kind: "practice",
      body: mdx("steps/17-the-sun.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "shine-the-sun",
          text: 'Declare the pure function `inCircle(x, y, cx, cy, r)`, which returns whether `(x, y)` is no further than `r` from `(cx, cy)`. Use it in a stamp `disc(cx, cy, r, color)` that checks every cell of the grid, and draw the sun with `disc(13, 2, 2, "gold")`.',
          checks: [
            call(
              "inCircle",
              [13, 2, 13, 2, 2],
              true,
              "`inCircle` should return true for the centre itself.",
            ),
            call(
              "inCircle",
              [15, 2, 13, 2, 2],
              true,
              "`inCircle` should return true for a point exactly `r` away: (15, 2) is 2 from (13, 2).",
            ),
            call(
              "inCircle",
              [15, 4, 13, 2, 2],
              false,
              "`inCircle` should return false for (15, 4), which is more than 2 from (13, 2) across the diagonal.",
            ),
            gridShows(
              picture(8),
              "A round gold sun should shine in the top-right corner of the sky, centred on (13, 2), 2 cells out from the middle.",
            ),
          ],
          hints: [
            "Compare squares instead of distances: the gap in x squared, plus the gap in y squared, against r squared.",
            "A [pure function](/reference/pure-function) only reads its parameters and returns an answer, with no [side effects](/reference/side-effect). `disc` does the drawing: a loop over every row and column that calls `setCell` only when `inCircle` says yes. See the Pure functions step.",
            "function inCircle(x, y, cx, cy, r) {\n  return (x - __) * (x - __) + (y - __) * (y - __) <= _ * _;\n}",
          ],
        },
      ],
      filesAfter: files("after/the-sun"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Eight kinds of function, one picture.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for adding to your stamp pad.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Write a `cloud(x, y)` stamp from two calls to `disc`, and repeat it across the sky with `repeatAcross`.",
    "Give `roof` a fifth parameter, `step = 1`, so the same function can draw a steeper or flatter roof.",
    "Make a closure `makeCounter()` that counts how many cells your stamps colour, and print the total at the end.",
  ],
});
