import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comment and the import locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 3 }];

/** Where the tree's first branches end (stem 80 from (0, -180), turns of 30, shrink 0.7). */
const FORK: [number, number] = [0, -100];
const LEFT_TWIG: [number, number] = [-28, -51.5];
const RIGHT_TWIG: [number, number] = [28, -51.5];
const RIGHT_RIGHT: [number, number] = [61.95, -31.9];

/** A hoist/pen check by predicate. */
const pen = (predicate: string, args: unknown[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  predicate,
  args,
  message,
});

/** A hoist/pen check that counts calls to one function. */
const penCount = (
  countOf: string,
  limits: { min?: number; exactly?: number },
  message: string,
) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  countOf,
  ...limits,
  message,
});

/** A hoist/pen check that these calls happen in this order (other calls may sit between). */
const penSequence = (sequence: { fn: string; args?: unknown[] }[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  sequence,
  message,
});

export default defineProject({
  slug: "fractal-tree",
  track: "functions",
  title: "Fractal tree",
  pitch:
    "Draw a whole tree with one short function that calls itself. Starting from a single trunk, you will write a branch function that draws a fork and puts the pen back where it found it, then let it call itself so every branch grows two smaller ones. You will add a base case, use the depth for thickness and colour, make the angle a parameter so the same function draws a bush, hang a leaf on every twig and finally make the function count its own branches. Every change shows up in the drawing.",
  minutes: 150,
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "parameters", "return-values", "pen"],
  prerequisites: [
    "functions/declaring-and-calling",
    "functions/parameters-and-return",
    "functions/recursion",
    "decisions-and-loops/if-else",
    "first-steps/calling-functions",
  ],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a tree drawn by a function that calls itself.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Drawing functions, recursion, base cases and recursive return values.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished tree and watch the order the pen draws in.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "back-to-the-pen",
      title: "Back to the pen",
      summary: "A reminder of the pen, plus negative turns, backward moves and starting low.",
      kind: "concept",
      body: mdx("steps/04-back-to-the-pen.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\npenUp();\ngoto(0, -150);\npenDown();\nmove(100);\nturn(-45);\nmove(60);\nmove(-60);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-trunk",
      title: "The trunk",
      summary: "Move the pen to the bottom of the canvas and draw the trunk.",
      kind: "practice",
      body: mdx("steps/05-the-trunk.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-the-trunk",
          text: "Lift the pen, go to `(0, -180)`, put the pen down, and draw a trunk 80 steps long with `move(80)`.",
          checks: [
            pen(
              "travelsWithPenUp",
              [0, -180],
              "The pen should reach (0, -180) with the pen lifted, so no line is drawn on the way.",
            ),
            pen(
              "linesConnect",
              [[[0, -180], FORK]],
              "A trunk 80 steps long should go straight up from (0, -180).",
            ),
          ],
          hints: [
            "Four calls: lift, jump, lower, draw.",
            "`penUp()` stops later moves from drawing, and `goto(x, y)` jumps to a point. Each is a [function call](/reference/function-call) with its [arguments](/reference/argument) in round brackets. See the Back to the pen step.",
            "penUp();\ngoto(_, ____);\npenDown();\nmove(__);",
          ],
        },
      ],
      filesAfter: files("after/the-trunk"),
    },
    {
      id: "leave-the-pen-as-you-found-it",
      title: "Leave the pen as you found it",
      summary: "Put a drawing in a function that brings the pen back to where it started.",
      kind: "concept",
      body: mdx("steps/06-leave-the-pen-as-you-found-it.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\nfunction flag(size) {\n  move(size);\n  turn(90);\n  move(size / 2);\n  move(-size / 2);\n  turn(-90);\n  move(-size);\n}\n\npenUp();\ngoto(0, -100);\npenDown();\nflag(80);\nturn(-60);\nflag(60);\nturn(120);\nflag(40);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-first-fork",
      title: "The first fork",
      summary: "Write branch(length): a stem, two twigs, and back to the start.",
      kind: "practice",
      body: mdx("steps/07-the-first-fork.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-a-fork",
          text: "Declare `branch(length)` that draws the stem, a twig 30 degrees left and one 30 degrees right (each `length * 0.7` long), and returns to its start, then call `branch(80)` instead of `move(80)`.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "branch", kind: "any" },
              message: "Declare a function called `branch`.",
            },
            pen(
              "linesConnect",
              [[[0, -180], FORK]],
              "`branch(80)` should draw the stem straight up from (0, -180), 80 steps long.",
            ),
            pen(
              "linesConnect",
              [[FORK, LEFT_TWIG]],
              "A twig should grow from the top of the stem, 30 degrees to the left and 0.7 times as long as the stem.",
            ),
            pen(
              "linesConnect",
              [[FORK, RIGHT_TWIG]],
              "A second twig should grow from the top of the stem, 30 degrees to the right and as long as the first.",
            ),
            penCount(
              "penUp",
              { min: 2 },
              "`branch` should lift the pen before it goes back down the stem.",
            ),
          ],
          hints: [
            "Draw the stem, then the left twig out and back, then the right twig out and back, then undo the turns and the stem.",
            "A [function declaration](/reference/function-declaration) with a [parameter](/reference/parameter) lets one call draw the whole fork. `turn(-30)` turns left, `move(-n)` goes back. Undo every move in reverse order, as the Leave the pen as you found it step shows.",
            "function branch(length) {\n  move(______);\n  turn(___);\n  move(length * 0.7);\n  move(-length * 0.7);\n  turn(__);\n  move(length * 0.7);\n  move(-length * 0.7);\n  turn(___);\n  penUp();\n  move(_______);\n  penDown();\n}",
          ],
        },
      ],
      filesAfter: files("after/the-first-fork"),
    },
    {
      id: "a-function-that-calls-itself",
      title: "A function that calls itself",
      summary: "Recursion, the base case, and what happens without one.",
      kind: "concept",
      body: mdx("steps/08-a-function-that-calls-itself.mdx"),
      example: {
        files: {
          "main.js":
            'function countdown(n) {\n  if (n === 0) {\n    console.log("Lift off!");\n    return;\n  }\n  console.log(n);\n  countdown(n - 1);\n}\n\ncountdown(3);\n',
        },
        mode: "console",
      },
    },
    {
      id: "let-it-grow",
      title: "Let it grow",
      summary: "Replace the twigs with calls to branch itself, and add a base case.",
      kind: "practice",
      body: mdx("steps/09-let-it-grow.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "call-itself",
          text: "Replace each twig with a call to `branch(length * 0.7)`, and make `branch` return straight away when `length` is less than 10.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "recursiveCall", name: "branch" },
              message: "`branch` should call itself to draw the smaller branches.",
            },
            penCount(
              "move",
              { min: 100 },
              "The tree should have many levels of branches, each drawn with a move out and a move back.",
            ),
            pen(
              "linesConnect",
              [[FORK, RIGHT_TWIG, RIGHT_RIGHT]],
              "Each smaller branch should start at the fork of the branch below it, so `branch` must bring the pen back to its start every time.",
            ),
          ],
          hints: [
            "Each twig was a `move` out and a `move` back. One call to `branch` with a shorter length replaces both lines. The base case goes at the very top.",
            "A [recursive](/reference/recursion) function calls itself, and its [base case](/reference/base-case) returns before the call when the job is small enough. Without the base case, the calls never stop. See the step called A function that calls itself.",
            "function branch(length) {\n  if (length < __) {\n    ______;\n  }\n  move(length);\n  turn(-30);\n  ______(length * 0.7);\n  turn(60);\n  ______(length * 0.7);\n  turn(-30);\n  // ... back down the stem, as before\n}",
          ],
        },
      ],
      filesAfter: files("after/let-it-grow"),
    },
    {
      id: "counting-levels",
      title: "Counting levels",
      summary: "Pass the number of levels left as a depth parameter.",
      kind: "concept",
      body: mdx("steps/10-counting-levels.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\nfunction stairs(size, depth) {\n  if (depth === 0) {\n    return;\n  }\n  move(size);\n  turn(90);\n  move(size);\n  turn(-90);\n  stairs(size, depth - 1);\n}\n\npenUp();\ngoto(-100, -100);\npenDown();\nstairs(40, 4);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "seven-levels",
      title: "Seven levels",
      summary: "Stop the recursion by depth instead of length, and draw 7 levels.",
      kind: "practice",
      body: mdx("steps/11-seven-levels.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "depth-counter",
          text: "Give `branch` a `depth` parameter, stop when it is 0, pass `depth - 1` to both calls, and draw the tree with `branch(80, 7)`.",
          checks: [
            penCount(
              "move",
              { exactly: 254 },
              "With a depth of 7 the tree should have 127 branches, each drawn with one move out and one move back. Let only the depth decide when to stop.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "recursiveCall", name: "branch" },
              message: "`branch` should still call itself for the smaller branches.",
            },
          ],
          hints: [
            "Three changes inside `branch` (the parameter, the base case, the two calls) and one in the call at the bottom.",
            "The depth is a [parameter](/reference/parameter) that counts down: each call passes one less than it got, and the call that gets 0 returns at once. See the Counting levels step.",
            "function branch(length, _____) {\n  if (depth === _) {\n    return;\n  }\n  // ...\n  branch(length * 0.7, _____ - 1);\n  // ...\n}\n\nbranch(80, _);",
          ],
        },
      ],
      filesAfter: files("after/seven-levels"),
    },
    {
      id: "using-the-depth",
      title: "Using the depth",
      summary: "Use each call's depth for its line width and, with if and else, its colour.",
      kind: "concept",
      body: mdx("steps/12-using-the-depth.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto, color, width } from "hoist/pen";\n\nfunction stairs(size, depth) {\n  if (depth === 0) {\n    return;\n  }\n  width(depth * 2);\n  if (depth > 2) {\n    color("slategray");\n  } else {\n    color("orange");\n  }\n  move(size);\n  turn(90);\n  move(size);\n  turn(-90);\n  stairs(size * 0.8, depth - 1);\n}\n\npenUp();\ngoto(-120, -120);\npenDown();\nstairs(60, 5);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "bark-and-twigs",
      title: "Bark and twigs",
      summary: "Make each branch as thick as its depth, and colour old and young branches.",
      kind: "practice",
      body: mdx("steps/13-bark-and-twigs.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "width-by-depth",
          text: "Call `width(depth)` inside `branch`, after the base case and before the stem is drawn.",
          checks: [
            penSequence(
              [
                { fn: "width", args: [7] },
                { fn: "move", args: [80] },
              ],
              "The trunk, at depth 7, should be drawn 7 pixels wide.",
            ),
            penSequence(
              [{ fn: "width", args: [1] }, { fn: "move" }],
              "The smallest twigs, at depth 1, should be drawn 1 pixel wide.",
            ),
          ],
          hints: [
            "One line, inside `branch`, before `move(length)`.",
            "Every call has its own `depth` [parameter](/reference/parameter), so each branch can set its own width before it draws. See the Using the depth step.",
            "width(_____);\nmove(length);",
          ],
        },
        {
          id: "colour-by-depth",
          text: "After the width, use `if` and `else` to set the colour to `sienna` when `depth` is above 3, and `forestgreen` otherwise.",
          checks: [
            pen(
              "usesAtLeastNColors",
              [2],
              "The tree should use two colours: one for the older branches and one for the young ones.",
            ),
            penCount(
              "color",
              { min: 127 },
              "Every branch should set its own colour from its depth, before it is drawn.",
            ),
          ],
          hints: [
            "The colour depends on `depth`, so the `if` goes inside `branch`, next to `width(depth)`.",
            "An `if` with an `else` runs exactly one of its two blocks. The condition compares this call's `depth` with 3. See the Using the depth step.",
            'if (depth > _) {\n  color("______");\n} else {\n  color("___________");\n}',
          ],
        },
      ],
      filesAfter: files("after/bark-and-twigs"),
    },
    {
      id: "one-more-parameter",
      title: "One more parameter",
      summary: "Turn typed-in numbers into a parameter and pass it down every call.",
      kind: "concept",
      body: mdx("steps/14-one-more-parameter.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\nfunction fork(length, angle) {\n  move(length);\n  turn(-angle);\n  move(length / 2);\n  move(-length / 2);\n  turn(angle * 2);\n  move(length / 2);\n  move(-length / 2);\n  turn(-angle);\n  penUp();\n  move(-length);\n  penDown();\n}\n\npenUp();\ngoto(-100, -100);\npenDown();\nfork(80, 15);\n\npenUp();\ngoto(100, -100);\npenDown();\nfork(80, 60);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-angle",
      title: "The angle",
      summary: "Add an angle parameter, then use the same function to plant a bush.",
      kind: "practice",
      body: mdx("steps/15-the-angle.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "angle-parameter",
          text: "Give `branch` a third parameter, `angle`, use it for all three turns, pass it to both calls, and draw the tree with `branch(80, 7, 25)`.",
          checks: [
            penSequence(
              [
                { fn: "turn", args: [-25] },
                { fn: "turn", args: [50] },
                { fn: "turn", args: [-25] },
              ],
              "The tree's branches should turn 25 degrees left, then 50 right, then 25 left again.",
            ),
            penCount(
              "move",
              { min: 254 },
              "The tree should still have all seven levels, so the angle must be passed to every call.",
            ),
          ],
          hints: [
            "Replace 30 with `angle` and 60 with `angle * 2` inside `branch`, and add `angle` as the third argument everywhere `branch` is called.",
            "A recursive call must pass every [parameter](/reference/parameter) along. A missing [argument](/reference/argument) is `undefined`, and the pen cannot turn by `NaN`. See the One more parameter step.",
            "function branch(length, depth, _____) {\n  // ...\n  turn(-_____);\n  branch(length * 0.7, depth - 1, _____);\n  turn(_____ * 2);\n  branch(length * 0.7, depth - 1, _____);\n  turn(-_____);\n  // ...\n}\n\nbranch(80, 7, __);",
          ],
        },
        {
          id: "plant-a-bush",
          text: "Below the tree, lift the pen, go to `(150, -180)`, put it down and call `branch(30, 4, 40)`.",
          checks: [
            pen(
              "travelsWithPenUp",
              [150, -180],
              "The pen should reach (150, -180) with the pen lifted, so no line joins the tree to the bush.",
            ),
            pen(
              "linesConnect",
              [
                [
                  [150, -180],
                  [150, -150],
                ],
              ],
              "The bush should grow straight up from (150, -180), with a stem 30 steps long.",
            ),
            penSequence(
              [
                { fn: "turn", args: [-40] },
                { fn: "turn", args: [80] },
              ],
              "The bush's branches should turn by its own angle of 40 degrees, so every turn inside `branch` must use the `angle` parameter.",
            ),
          ],
          hints: [
            "It is the same four-line pattern you used for the tree: lift, jump, lower, then call.",
            "The same [function](/reference/function) draws a different plant when you call it with different [arguments](/reference/argument).",
            "penUp();\ngoto(___, ____);\npenDown();\nbranch(__, _, __);",
          ],
        },
      ],
      filesAfter: files("after/the-angle"),
    },
    {
      id: "work-at-the-tips",
      title: "Work at the tips",
      summary: "Let the base case draw, and let a recursive function add up a result.",
      kind: "concept",
      body: mdx("steps/16-work-at-the-tips.mdx"),
      example: {
        files: {
          "main.js":
            "function countSteps(depth) {\n  if (depth === 0) {\n    return 0;\n  }\n  return 1 + countSteps(depth - 1);\n}\n\nfunction count(depth) {\n  if (depth === 0) {\n    return 0;\n  }\n  const left = count(depth - 1);\n  const right = count(depth - 1);\n  return 1 + left + right;\n}\n\nconsole.log(countSteps(3));\nconsole.log(count(1), count(2), count(3));\n",
        },
        mode: "console",
      },
    },
    {
      id: "leaves-and-a-count",
      title: "Leaves and a count",
      summary: "Draw a leaf in the base case, then make branch return how many branches it drew.",
      kind: "practice",
      body: mdx("steps/17-leaves-and-a-count.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "leaves-at-the-tips",
          text: "In the base case, before returning, set the colour to `yellowgreen` and draw `circle(3)`.",
          checks: [
            penCount(
              "circle",
              { exactly: 144 },
              "Every twig tip should get exactly one leaf: 128 on the tree and 16 on the bush.",
            ),
            pen(
              "usesAtLeastNColors",
              [3],
              "The leaves should have a colour of their own, different from the branches.",
            ),
          ],
          hints: [
            "The base case runs once at the tip of every twig. Add two lines inside it, above the `return`.",
            "The [base case](/reference/base-case) of a recursive function can do work before it returns. When it runs, the pen is at the tip of a twig. See the Work at the tips step.",
            'if (depth === 0) {\n  color("___________");\n  ______(3);\n  return;\n}',
          ],
        },
        {
          id: "count-the-branches",
          text: "Make `branch` return 0 in the base case and `1 + left + right` otherwise, store the tree's count in `branches`, and print `The tree has 127 branches.`",
          checks: [
            {
              type: "call",
              fn: "branch",
              args: [10, 0, 30],
              expected: 0,
              message: "The base case should return 0, because it draws no branch.",
            },
            {
              type: "call",
              fn: "branch",
              args: [10, 3, 30],
              expected: 7,
              message:
                "`branch` with a depth of 3 should return 7: its own branch plus what its two calls return.",
            },
            {
              type: "value",
              name: "branches",
              expected: 127,
              message: "`branches` should hold what the tree's call to `branch` returns.",
            },
            {
              type: "output",
              mode: "contains",
              expected: "The tree has 127 branches.",
              message:
                "The console should say how many branches the tree has, worded as in the task.",
            },
          ],
          hints: [
            "Keep each call's answer in a `const`, then add them up at the end. The base case returns a number too.",
            "A [return value](/reference/return-value) can be built from the return values of the function's own calls. A bare `return;` gives `undefined`, and adding `undefined` gives [NaN](/reference/nan). See the Work at the tips step.",
            "const left = branch(length * 0.7, depth - 1, angle);\n// ...\nconst right = branch(length * 0.7, depth - 1, angle);\n// ...\nreturn _ + ____ + _____;\n\nconst branches = branch(80, 7, 25);\nconsole.log(`The tree has ${________} branches.`);",
          ],
        },
      ],
      filesAfter: files("after/leaves-and-a-count"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Drawing functions, recursion, base cases and recursive return values.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for growing your tree further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a shrink parameter in place of the typed-in 0.7, and compare trees with 0.6 and 0.75.",
    "Make the tree lean by turning the left and right branches by different angles.",
    "Plant a small forest: call branch several times with different positions, sizes, depths and angles.",
  ],
});
