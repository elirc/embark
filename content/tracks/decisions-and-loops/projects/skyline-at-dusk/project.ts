import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import, the numbers and the sky locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 23 }];

/** The starting file's street line and tower size. */
const STREET = -150;
const TOWER_WIDTH = 40;
const TOWERS = [0, 1, 2, 3, 4, 5, 6, 7];

/** Tower `i`'s left edge. */
const left = (i: number) => -190 + i * 50;

/** Heights after each step: one size, odd and even, then the tall pair in the middle. */
const FLAT = () => 120;
const ODD_EVEN = (i: number) => (i % 2 === 0 ? 160 : 100);
const FINISHED = (i: number) => (i === 3 || i === 4 ? 220 : ODD_EVEN(i));

/** Tower `i`'s outline as a closed chain of corners. */
const outline = (i: number, height: number) => [
  [left(i), STREET],
  [left(i) + TOWER_WIDTH, STREET],
  [left(i) + TOWER_WIDTH, STREET + height],
  [left(i), STREET + height],
  [left(i), STREET],
];

/** The centre of every window of the finished skyline; `lit` leaves out the dark ones. */
function windows(lit: boolean): number[][] {
  const out: number[][] = [];
  for (const i of TOWERS) {
    for (let floor = 1; floor * 20 < FINISHED(i); floor++) {
      if (lit && (floor + i) % 3 === 0) continue;
      out.push([left(i) + 20, STREET + floor * 20]);
    }
  }
  return out;
}
const LIT = windows(true);

/** The stars left of the moon, zig-zagging between two heights. */
const STARS = [-180, -135, -90, -45, 0, 45, 90].map((x, n) => [x, n % 2 === 0 ? 175 : 145]);

/** A helperCalls check with a pen predicate. */
const pen = (predicate: string, args: unknown[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  predicate,
  args,
  message,
});

/** One outline check per listed tower, all with the same message. */
const towersShow = (which: number[], height: (i: number) => number, message: string) =>
  which.map((i) => pen("linesConnect", [outline(i, height(i))], message));

export default defineProject({
  slug: "skyline-at-dusk",
  track: "decisions-and-loops",
  title: "Skyline at dusk",
  pitch:
    "Draw a city street at nightfall without drawing a single tower by hand. One for loop puts eight towers side by side, if and else if decide how tall each one is, and a switch picks its colour. A loop inside the loop lights a column of windows, continue leaves some of them dark, a while loop scatters stars across the sky until break stops them at the moon, and a counter tells you how many windows are lit. Every task changes the skyline you see.",
  minutes: 150,
  access: "pro",
  concepts: [
    "for-loops",
    "if-else",
    "logical-operators",
    "switch",
    "nested-loops",
    "while-loops",
    "break",
    "continue",
    "counters",
  ],
  prerequisites: [
    "first-steps/variables",
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/if-else",
    "decisions-and-loops/logical-operators",
    "decisions-and-loops/switch-and-conditional",
    "decisions-and-loops/while-loops",
    "decisions-and-loops/for-loops",
    "decisions-and-loops/break-and-continue",
    "decisions-and-loops/nested-loops",
    "decisions-and-loops/tracing-loops",
  ],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a city skyline that loops and decisions draw for you.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "for, if, switch, nested loops, while, break, continue and counters.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished skyline and see which loop draws which part.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "one-loop-many-shapes",
      title: "One loop, many shapes",
      summary: "Work out each shape's position from the loop counter.",
      kind: "concept",
      body: mdx("steps/04-one-loop-many-shapes.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, fill, color } from "hoist/pen";\n\ncolor("teal");\nfor (let i = 0; i < 5; i++) {\n  const x = -150 + i * 60;\n  penUp();\n  goto(x, 0);\n  penDown();\n  goto(x + 40, 0);\n  goto(x + 40, 40);\n  goto(x, 40);\n  goto(x, 0);\n  fill();\n  console.log(`Square ${i} starts at x = ${x}`);\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "a-row-of-towers",
      title: "A row of towers",
      summary: "Wrap the single tower in a for loop so eight towers line the street.",
      kind: "practice",
      body: mdx("steps/05-a-row-of-towers.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "eight-towers",
          text: "Put the tower's code inside a `for` loop that counts `i` from `0` up to `towerCount`, and work out `x` as `-190 + i * 50`.",
          checks: [
            ...towersShow(
              TOWERS,
              FLAT,
              "Eight towers, each 120 tall and 40 wide, should stand side by side along the street, 50 apart.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "for" },
              message: "Draw the towers with a for loop, so one block of code draws all eight.",
            },
          ],
          hints: [
            "The tower code stays almost the same. It moves inside the loop's curly brackets, and `x` now depends on `i`.",
            "A [for loop](/reference/for-loop) runs its block once for each value of the counter. Tower 0 starts at -190, and each next tower starts 50 further right, so `x` is -190 plus 50 for every tower before it. See the One loop, many shapes step.",
            "for (let i = _; i < __________; i++) {\n  const x = -190 + _ * __;\n  const height = 120;\n  // ... the rest of the tower code\n}",
          ],
        },
      ],
      filesAfter: files("after/a-row-of-towers"),
    },
    {
      id: "choosing-inside-a-loop",
      title: "Choosing inside a loop",
      summary: "Let an if statement decide something different on each pass.",
      kind: "concept",
      body: mdx("steps/06-choosing-inside-a-loop.mdx"),
      example: {
        files: {
          "main.js":
            'for (let i = 0; i < 6; i++) {\n  let size;\n  if (i === 0 || i === 5) {\n    size = "small";\n  } else if (i % 2 === 0) {\n    size = "big";\n  } else {\n    size = "medium";\n  }\n  console.log(`Box ${i} is ${size}`);\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "heights",
      title: "Heights",
      summary: "Make the towers different heights, with two tall towers in the middle.",
      kind: "practice",
      body: mdx("steps/07-heights.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "odd-and-even-heights",
          text: "Declare `height` with `let` and use `if` and `else` so towers with an even `i` are `160` tall and towers with an odd `i` are `100` tall.",
          checks: towersShow(
            [0, 1, 2, 5, 6, 7],
            ODD_EVEN,
            "Towers with an even number (0, 2, 4, 6) should be 160 tall and towers with an odd number should be 100 tall.",
          ),
          hints: [
            "Only the height line changes. The decision depends on `i`.",
            "The [remainder](/reference/remainder) `i % 2` is 0 for even numbers and 1 for odd ones. Declare `let height;` first, then give it a value in each [branch](/reference/branch). See the Choosing inside a loop step.",
            "let height;\nif (i % _ === _) {\n  height = ___;\n} else {\n  height = ___;\n}",
          ],
        },
        {
          id: "tall-middle",
          text: "Add a first test with `||` so the two middle towers, `i` equal to `3` or `4`, are `220` tall, and turn the old `if` into `else if`.",
          checks: [
            ...towersShow(
              [3, 4],
              FINISHED,
              "The two towers in the middle, numbers 3 and 4, should be the tallest: 220.",
            ),
            ...towersShow(
              [0, 1, 2, 5, 6, 7],
              FINISHED,
              "The other towers should keep their heights: 160 for even numbers and 100 for odd ones.",
            ),
          ],
          hints: [
            "The new test goes first, so it wins for towers 3 and 4.",
            "The [logical operator](/reference/logical-operator) `||` is true when either side is true. In an `if`, `else if`, `else` chain only the first true test runs, so the order of the tests matters.",
            "if (i === _ || i === _) {\n  height = ___;\n} else if (i % 2 === 0) {",
          ],
        },
      ],
      filesAfter: files("after/heights"),
    },
    {
      id: "switch-on-a-remainder",
      title: "switch on a remainder",
      summary: "Pick one of several values with switch, and see why each case needs break.",
      kind: "concept",
      body: mdx("steps/08-switch-on-a-remainder.mdx"),
      example: {
        files: {
          "main.js":
            'for (let day = 0; day < 7; day++) {\n  let job;\n  switch (day % 3) {\n    case 0:\n      job = "water the plants";\n      break;\n    case 1:\n      job = "sweep the yard";\n      break;\n    default:\n      job = "rest";\n  }\n  console.log(`Day ${day}: ${job}`);\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "colours",
      title: "Colours",
      summary: "Give the towers three colours in turn with a switch.",
      kind: "practice",
      body: mdx("steps/09-colours.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "three-colours",
          text: 'Replace the `color("slategray")` line with a `switch` on `i % 3`: case `0` is `"slategray"`, case `1` is `"steelblue"` and every other value is `"cadetblue"`.',
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: TOWERS.map((i) => ({
                fn: "color",
                args: [["slategray", "steelblue", "cadetblue"][i % 3]],
              })),
              message:
                "The towers should take the three colours in turn from the left: slategray, steelblue, cadetblue, then slategray again.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "switch" },
              message: "Choose the colour with a switch statement.",
            },
          ],
          hints: [
            "`i % 3` can only be 0, 1 or 2, so you need two cases and a default.",
            "A [switch statement](/reference/switch-statement) jumps to the case that matches. End each case with `break`, or it falls through and runs the next case too. See the switch on a remainder step.",
            'switch (i % _) {\n  case _:\n    color("_________");\n    break;\n  case _:\n    color("_________");\n    break;\n  default:\n    color("_________");\n}',
          ],
        },
      ],
      filesAfter: files("after/colours"),
    },
    {
      id: "loops-inside-loops",
      title: "Loops inside loops",
      summary: "Run a whole loop on every pass of another, and skip a pass with continue.",
      kind: "concept",
      body: mdx("steps/10-loops-inside-loops.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, circle, color } from "hoist/pen";\n\ncolor("darkorange");\nfor (let row = 0; row < 3; row++) {\n  for (let col = 0; col < 5; col++) {\n    if (col === 2) {\n      continue;\n    }\n    penUp();\n    goto(-100 + col * 50, 50 - row * 50);\n    penDown();\n    circle(10);\n  }\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "windows",
      title: "Windows",
      summary: "Light a column of windows in every tower, then leave some of them dark.",
      kind: "practice",
      body: mdx("steps/11-windows.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "light-the-windows",
          text: 'After each tower is filled, call `color("gold")` and add a loop that counts `floor` from `1` while `floor * 20 < height`, drawing a `circle(5)` at `(x + 20, street + floor * 20)`.',
          checks: [
            pen(
              "circlesAt",
              [LIT, 5],
              "Every tower should have a column of windows down its middle, one every 20 from the street up to just below its top.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "color", args: ["gold"] },
                { fn: "circle", args: [5] },
              ],
              message: 'Call color("gold") before the windows are drawn, so they shine.',
            },
          ],
          hints: [
            "The new loop goes inside the tower loop, after the `fill()`, so it runs once for every tower.",
            "A [nested loop](/reference/nested-loop) runs from start to finish on every pass of the outer loop. Here the inner loop's condition uses this tower's `height`, so tall towers get more windows. Lift the pen before each window. See the Loops inside loops step.",
            'color("____");\nfor (let floor = _; floor * 20 < ______; floor++) {\n  penUp();\n  goto(x + __, street + _____ * 20);\n  penDown();\n  circle(_);\n}',
          ],
        },
        {
          id: "dark-windows",
          text: "At the start of the window loop, `continue` past the window when `(floor + i) % 3` is `0`, so those windows stay dark.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              countOf: "circle",
              exactly: LIT.length,
              message:
                "Only some windows should be lit: skip the window whenever floor plus the tower's number divides exactly by 3.",
            },
            pen("circlesAt", [LIT, 5], "The windows that stay lit should not move."),
          ],
          hints: [
            "One if statement at the top of the inner loop, with continue inside it.",
            "[continue](/reference/continue) skips the rest of this pass and goes straight on to the next one, so the lines that draw the window are not reached. Put brackets round `floor + i` before taking `% 3`.",
            "if ((_____ + _) % 3 === _) {\n  ________;\n}",
          ],
        },
      ],
      filesAfter: files("after/windows"),
    },
    {
      id: "while-and-break",
      title: "while and break",
      summary: "Repeat until a condition fails, and leave a loop early with break.",
      kind: "concept",
      body: mdx("steps/12-while-and-break.mdx"),
      example: {
        files: {
          "main.js":
            'let x = -160;\nlet up = true;\nwhile (x < 200) {\n  if (x > 50) {\n    console.log("Stopped early at", x);\n    break;\n  }\n  console.log(x, up ? "high" : "low");\n  up = !up;\n  x += 70;\n}\nconsole.log("After the loop, x is", x);\n',
        },
        mode: "console",
      },
    },
    {
      id: "night-sky",
      title: "Night sky",
      summary: "Scatter stars across the sky with a while loop, and stop them at the moon.",
      kind: "practice",
      body: mdx("steps/13-night-sky.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "scatter-the-stars",
          text: 'After the tower loop, call `color("white")`, declare `let sx = -180;` and `let high = true;`, and use a `while` loop that runs while `sx < 200` to draw a `circle(2)` at `(sx, high ? 175 : 145)`, then flip `high` with `!` and add `45` to `sx`.',
          checks: [
            pen(
              "circlesAt",
              [STARS, 2],
              "Small stars should run across the sky from the left, 45 apart, taking turns between a high and a low row.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "while" },
              message: "Place the stars with a while loop.",
            },
          ],
          hints: [
            "Two let lines, then a while loop whose body lifts the pen, goes to the star, puts the pen down, draws, flips `high` and moves `sx`.",
            "A [while loop](/reference/while-loop) repeats while its condition is true, so something in the body must change `sx` or it never stops. `!high` is the opposite [boolean](/reference/boolean), and `high ? 175 : 145` picks one of two numbers. See the while and break step.",
            'color("_____");\nlet sx = ____;\nlet high = ____;\nwhile (sx < ___) {\n  penUp();\n  goto(sx, high ? ___ : ___);\n  penDown();\n  circle(_);\n  high = _____;\n  sx += __;\n}',
          ],
        },
        {
          id: "rise-the-moon",
          text: 'Declare `const moonX = 140;` above the stars and `break` out of the star loop as soon as `sx > moonX - 30`. Then draw the moon: in `"lemonchiffon"` with `width(5)`, circles of radius `4`, `8` and so on up to `24`, all centred at `(moonX, 150)`.',
          checks: [
            pen(
              "circlesAt",
              [[[140, 150]], 24],
              "A moon should sit high on the right, centred at (140, 150), with its outer circle 24 across from the middle.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/pen",
              countOf: "circle",
              min: LIT.length + STARS.length + 6,
              message:
                "The moon should be six circles inside each other, with radius 4, 8, 12, 16, 20 and 24, so it looks solid.",
            },
            {
              type: "value",
              name: "sx",
              expected: 135,
              message:
                "The star loop should stop at the first `sx` that is too close to the moon, so no star is drawn on top of it.",
            },
            pen("circlesAt", [STARS, 2], "The stars left of the moon should still be there."),
          ],
          hints: [
            "Two changes: an if with break at the top of the while loop, and a short for loop for the moon after it.",
            "[break](/reference/break) leaves the loop at once, and the program carries on after it. The moon is one `goto`, then a for loop whose counter is the radius: it starts at 4 and goes up by 4 while it is 24 or less.",
            'if (sx > moonX - __) {\n  _____;\n}\n\ncolor("lemonchiffon");\nwidth(_);\npenUp();\ngoto(_____, 150);\npenDown();\nfor (let r = _; r <= __; r += _) {\n  circle(_);\n}',
          ],
        },
      ],
      filesAfter: files("after/night-sky"),
    },
    {
      id: "counting-as-you-go",
      title: "Counting as you go",
      summary: "Keep a running count in a let variable, and trace it by hand.",
      kind: "concept",
      body: mdx("steps/14-counting-as-you-go.mdx"),
      example: {
        files: {
          "main.js":
            "let skipped = 0;\nlet kept = 0;\nfor (let n = 1; n <= 10; n++) {\n  if (n % 4 === 0) {\n    skipped++;\n    continue;\n  }\n  kept++;\n}\nconsole.log(`Kept ${kept}, skipped ${skipped}`);\n",
        },
        mode: "console",
      },
    },
    {
      id: "lit-windows",
      title: "Lit windows",
      summary: "Count the lit windows while they are drawn, and print the total.",
      kind: "practice",
      body: mdx("steps/15-lit-windows.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "count-lit-windows",
          text: "Declare `let litWindows = 0;` before the tower loop, add one to it each time a window is drawn, and at the end print `Lit windows: ` followed by the count.",
          checks: [
            {
              type: "value",
              name: "litWindows",
              expected: LIT.length,
              message: "`litWindows` should end up as the number of windows that are lit.",
            },
            {
              type: "output",
              mode: "equals",
              expected: `Lit windows: ${LIT.length}`,
              message:
                "The console should show one line: the words Lit windows, a colon, a space and the count.",
            },
            pen("circlesAt", [LIT, 5], "The skyline itself should look the same as before."),
          ],
          hints: [
            "The count goes up right next to the `circle(5)` call, after the continue test.",
            "Declare the counter before both loops, so it is not set back to 0 for every tower, and add one with the [increment](/reference/increment) operator `++`. Print it once, after every loop has finished. See the Counting as you go step.",
            "let litWindows = _;\n// ... next to circle(5):\nlitWindows__;\n// ... at the end:\nconsole.log(`Lit windows: ${__________}`);",
          ],
        },
      ],
      filesAfter: files("after/lit-windows"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Loops, decisions and counters, all on one street.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your skyline further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Give every tower two columns of windows instead of one, with a third loop or a second circle in the window loop.",
    "Add a rule that makes every tower with `i % 4 === 1` a little shorter, and check that the two tall ones in the middle still win.",
    "Print one line per tower, such as `Tower 3: 220 tall, 7 windows lit`, by counting each tower's windows in a second counter.",
  ],
});
