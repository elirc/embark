import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the two title comments and the import locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 3 }];

/** The starting file's ground line. */
const GROUND = -120;

/** Every point of the lighthouse, worked out from the tower's width and height. */
function lighthouse(towerWidth: number, towerHeight: number) {
  const left = -towerWidth / 2;
  const right = towerWidth / 2;
  const top = GROUND + towerHeight;
  const band = towerHeight / 4;
  const lampRadius = towerWidth / 3;
  const lampY = top + lampRadius;
  const roofY = lampY + lampRadius;
  return {
    outline: [
      [left, GROUND],
      [right, GROUND],
      [right, top],
      [left, top],
      [left, GROUND],
    ],
    lowStripe: [
      [left, GROUND + band],
      [right, GROUND + band],
    ],
    highStripe: [
      [left, GROUND + band * 3],
      [right, GROUND + band * 3],
    ],
    lamp: [0, lampY],
    lampRadius,
    roof: [
      [left, roofY],
      [right, roofY],
      [0, roofY + 30],
      [left, roofY],
    ],
    rightBeam: [
      [0, lampY],
      [200, lampY + 40],
    ],
    leftBeam: [
      [0, lampY],
      [-200, lampY + 40],
    ],
    caption: `The lamp shines ${lampY - GROUND} px above the sea.`,
  };
}

/** The lighthouse with the starting file's numbers, and after the last step changes two of them. */
const FIRST = lighthouse(60, 180);
const TALLER = lighthouse(72, 200);

/** A helperCalls check with a pen predicate. */
const pen = (predicate: string, args: unknown[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  predicate,
  args,
  message,
});

/** A helperCalls check: these pen calls happen in this order (other calls may sit between). */
const penOrder = (sequence: { fn: string; args?: unknown[] }[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  sequence,
  message,
});

export default defineProject({
  slug: "harbour-lighthouse",
  track: "first-steps",
  title: "Harbour lighthouse",
  pitch:
    "Draw a lighthouse on a harbour wall, with every size worked out from three numbers at the top of the file. You will fix a broken line by reading its error, give names to the edges of the tower, move a stripe up the tower by changing a let variable, add a gold lamp, a filled roof and two beams of light, and print a caption built from the numbers. In the last step you change two numbers and watch the whole lighthouse grow to match.",
  minutes: 150,
  access: "free",
  concepts: [
    "variables",
    "const",
    "let",
    "arithmetic",
    "template-literals",
    "errors",
    "coordinates",
  ],
  prerequisites: [
    "first-steps/printing",
    "first-steps/variables",
    "first-steps/numbers",
    "first-steps/strings",
    "first-steps/calling-functions",
    "first-steps/reading-errors",
  ],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a lighthouse drawn from three numbers.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Reading errors, variables, sums, let and template literals.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished lighthouse and see its parts.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "errors-are-clues",
      title: "Errors are clues",
      summary: "When a program stops, the error names the problem and the line.",
      kind: "concept",
      body: mdx("steps/04-errors-are-clues.mdx"),
      example: {
        files: {
          "main.js":
            'import { goto, color } from "hoist/pen";\n\nconsole.log("Drawing starts");\ncolor("tomato");\ngoto(80, 80);\nconsole.log("Drawing ends");\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "calm-sea",
      title: "A calm sea",
      summary: "Read the error in the starting file and fix the line it points at.",
      kind: "practice",
      body: mdx("steps/05-calm-sea.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "fix-the-sea",
          text: "Run the program, read the error, and fix the misspelled function name on the line it points at, so the sea is drawn.",
          checks: [
            penOrder(
              [
                { fn: "color", args: ["steelblue"] },
                { fn: "goto", args: [200, GROUND] },
                { fn: "fill" },
              ],
              "The program should get to the end of the sea: set the colour to steelblue, draw the water line and fill it.",
            ),
          ],
          hints: [
            "The error message names a function that JavaScript does not know. Compare that name with the names in the import line.",
            "A [reference error](/reference/reference-error) such as `x is not defined` means a name is spelled differently from anything that exists. The [error](/reference/error) also gives a line number, so start looking there. Then compare the name on that line, letter by letter, with the names in the import line.",
            'col__("steelblue");',
          ],
        },
      ],
      filesAfter: files("after/calm-sea"),
    },
    {
      id: "names-for-numbers",
      title: "Names for numbers",
      summary: "Work out new numbers from old ones, and pass them to the pen.",
      kind: "concept",
      body: mdx("steps/06-names-for-numbers.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto } from "hoist/pen";\n\nconst size = 120;\nconst half = size / 2;\n\npenUp();\ngoto(-half, -half);\npenDown();\ngoto(half, -half);\ngoto(half, half);\ngoto(-half, half);\ngoto(-half, -half);\n\nconsole.log("Each side is", size, "and each corner is", half, "from the middle");\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-tower",
      title: "The tower",
      summary: "Name the tower's edges and draw its outline from corner to corner.",
      kind: "practice",
      body: mdx("steps/07-the-tower.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-the-tower",
          text: "Declare `left` as minus half of `towerWidth`, `right` as half of it and `towerTop` as `ground + towerHeight`, then draw the tower's outline with `goto`, starting and ending at `(left, ground)`.",
          checks: [
            pen(
              "linesConnect",
              [FIRST.outline],
              "The tower should be a closed outline: along the ground from left to right, up to the top, across and back down.",
            ),
            pen(
              "travelsWithPenUp",
              FIRST.outline[0],
              "Lift the pen on the way to the tower's first corner, so no line joins the sea to the tower.",
            ),
            {
              type: "noHardcode",
              name: "towerTop",
              mustDeriveFrom: ["towerHeight"],
              message:
                "`towerTop` should be worked out from `ground` and `towerHeight`, not typed as a number, so it moves when the tower's height changes.",
            },
            {
              type: "noHardcode",
              name: "right",
              mustDeriveFrom: ["towerWidth"],
              message:
                "`right` should be worked out from `towerWidth`, so the tower gets wider when `towerWidth` grows.",
            },
            {
              type: "noHardcode",
              name: "left",
              mustDeriveFrom: ["towerWidth"],
              message: "`left` should be worked out from `towerWidth` too: minus half of it.",
            },
          ],
          hints: [
            "Three const lines first. Then lift the pen, go to the first corner, lower the pen, and make four more goto calls.",
            "A [variable](/reference/variable) can hold the result of a sum, such as `towerWidth / 2`, and a minus sign in front of a name flips its sign. Once they have names, `left`, `right`, `ground` and `towerTop` can go straight into `goto`. See the Names for numbers step.",
            "const left = -__________ / 2;\nconst right = __________ / 2;\nconst towerTop = ______ + ___________;\n\npenUp();\ngoto(left, ground);\npenDown();\ngoto(_____, ______);\ngoto(_____, ________);\ngoto(____, ________);\ngoto(____, ______);",
          ],
        },
      ],
      filesAfter: files("after/the-tower"),
    },
    {
      id: "changing-a-let",
      title: "Changing a let",
      summary: "A let variable can take a new value, so one name can travel up the picture.",
      kind: "concept",
      body: mdx("steps/08-changing-a-let.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, width } from "hoist/pen";\n\nconst gap = 50;\nlet y = -50;\nwidth(6);\n\npenUp();\ngoto(-80, y);\npenDown();\ngoto(80, y);\n\ny = y + gap;\npenUp();\ngoto(-80, y);\npenDown();\ngoto(80, y);\n\ny = y + gap;\npenUp();\ngoto(-80, y);\npenDown();\ngoto(80, y);\n\nconsole.log("The last line is at y =", y);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "stripes",
      title: "Stripes",
      summary: "Paint two thick crimson stripes across the tower with one let variable.",
      kind: "practice",
      body: mdx("steps/09-stripes.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "first-stripe",
          text: 'Declare `const band = towerHeight / 4;` and `let stripeY = ground + band;`, call `color("crimson")` and `width(12)`, then draw a stripe from `(left, stripeY)` to `(right, stripeY)`.',
          checks: [
            pen(
              "linesConnect",
              [FIRST.lowStripe],
              "A stripe should cross the tower from its left edge to its right edge, one band above the ground.",
            ),
            penOrder(
              [
                { fn: "color", args: ["crimson"] },
                { fn: "goto", args: FIRST.lowStripe[1] },
              ],
              'Call color("crimson") before you draw the stripe, so it is red.',
            ),
            penOrder(
              [
                { fn: "width", args: [12] },
                { fn: "goto", args: FIRST.lowStripe[1] },
              ],
              "Call width(12) before you draw the stripe, so it is thick.",
            ),
          ],
          hints: [
            "Two declarations and two settings. Then lift the pen, go to the left edge, lower the pen, and make one more goto call.",
            "`band` is a quarter of the tower, so `ground + band` is a quarter of the way up. `color` and `width` change everything the pen draws after them. Draw from left to right.",
            'const band = towerHeight / 4;\nlet stripeY = ground + band;\ncolor("_______");\nwidth(__);\npenUp();\ngoto(____, _______);\npenDown();\ngoto(_____, _______);',
          ],
        },
        {
          id: "second-stripe",
          text: "Give `stripeY` a new value two bands higher with `stripeY = stripeY + band * 2;`, and draw a second stripe at the new height. Then call `width(2)` to make the pen thin again.",
          checks: [
            pen(
              "linesConnect",
              [FIRST.highStripe],
              "A second stripe should cross the tower three bands above the ground.",
            ),
            {
              type: "value",
              name: "stripeY",
              expected: 15,
              message:
                "`stripeY` should end up holding the height of the second stripe: its first value plus two bands.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "stripeY", kind: "let" },
              message: "Declare `stripeY` with let, because it gets a new value.",
            },
          ],
          hints: [
            "Do not declare a new variable. Give the one you have a new value, then repeat the four lines that draw a stripe.",
            "[Reassignment](/reference/reassignment) is the name, `=` and the new value, with no `let` in front. The right-hand side is worked out first, using the old value. See the Changing a let step.",
            "stripeY = _______ + band * _;\npenUp();\ngoto(left, _______);\npenDown();\ngoto(right, _______);\nwidth(_);",
          ],
        },
      ],
      filesAfter: files("after/stripes"),
    },
    {
      id: "circles-and-fills",
      title: "Circles and fills",
      summary: "Draw a circle around the pen, and fill a shape you have just outlined.",
      kind: "concept",
      body: mdx("steps/10-circles-and-fills.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, circle, color, fill } from "hoist/pen";\n\nconst radius = 30;\ncolor("teal");\npenUp();\ngoto(-80, 0);\npenDown();\ncircle(radius);\ncircle(radius / 2);\n\ncolor("black");\npenUp();\ngoto(40, -30);\npenDown();\ngoto(120, -30);\ngoto(80, 40);\ngoto(40, -30);\nfill("plum");\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "lamp-and-roof",
      title: "Lamp and roof",
      summary: "Put a gold lamp on top of the tower and a filled roof above it.",
      kind: "practice",
      body: mdx("steps/11-lamp-and-roof.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "light-the-lamp",
          text: 'Declare `lampRadius` as a third of `towerWidth` and `lampY` as `towerTop + lampRadius`, then draw a `"gold"` circle of radius `lampRadius` centred at `(0, lampY)`.',
          checks: [
            pen(
              "circlesAt",
              [[FIRST.lamp], FIRST.lampRadius],
              "A circle should sit on top of the tower, centred above its middle, with a radius of a third of the tower's width.",
            ),
            penOrder(
              [{ fn: "color", args: ["gold"] }, { fn: "circle" }],
              'Call color("gold") before you draw the lamp.',
            ),
            pen(
              "travelsWithPenUp",
              FIRST.lamp,
              "Lift the pen on the way to the lamp's centre, so no line leads to it.",
            ),
            {
              type: "noHardcode",
              name: "lampY",
              mustDeriveFrom: ["towerHeight"],
              message:
                "`lampY` should be worked out from `towerTop` and `lampRadius`, so the lamp stays on the tower when its height changes.",
            },
            {
              type: "noHardcode",
              name: "lampRadius",
              mustDeriveFrom: ["towerWidth"],
              message:
                "`lampRadius` should be worked out from `towerWidth`, not typed as a number.",
            },
          ],
          hints: [
            "Two const lines, a colour, the lift, go and lower pattern, and one circle call.",
            "A third of a number is the number divided by 3. `circle(radius)` draws around the point where the pen is, so go to `(0, lampY)` first. See the Circles and fills step.",
            'const lampRadius = __________ / 3;\nconst lampY = ________ + __________;\ncolor("____");\npenUp();\ngoto(0, _____);\npenDown();\ncircle(__________);',
          ],
        },
        {
          id: "raise-the-roof",
          text: 'Declare `roofY` as `lampY + lampRadius`, then outline a triangle from `(left, roofY)` to `(right, roofY)`, up to `(0, roofY + 30)` and back, and call `fill("crimson")`.',
          checks: [
            pen(
              "linesConnect",
              [FIRST.roof],
              "A triangle should sit on top of the lamp: a base as wide as the tower and a point 30 above the middle of it.",
            ),
            penOrder(
              [
                { fn: "goto", args: [0, (FIRST.roof[2] as number[])[1]] },
                { fn: "fill", args: ["crimson"] },
              ],
              'Call fill("crimson") after you draw the triangle, so the roof is filled.',
            ),
          ],
          hints: [
            "Lift the pen, go to the left end of the base, lower it, then make three goto calls and one fill call.",
            "`fill` fills the shape the pen has drawn since it last went down, so close the triangle first and fill straight after. The point of the roof is at `x` 0, the middle.",
            'const roofY = _____ + __________;\npenUp();\ngoto(____, _____);\npenDown();\ngoto(_____, _____);\ngoto(0, _____ + 30);\ngoto(____, _____);\nfill("_______");',
          ],
        },
      ],
      filesAfter: files("after/lamp-and-roof"),
    },
    {
      id: "text-from-numbers",
      title: "Text from numbers",
      summary: "Put the result of a sum inside a template literal.",
      kind: "concept",
      body: mdx("steps/12-text-from-numbers.mdx"),
      example: {
        files: {
          "main.js":
            'const floor = -100;\nconst kiteY = 140;\n\nconsole.log(`The kite flies ${kiteY - floor} px up.`);\nconsole.log(`Half way up is ${(kiteY - floor) / 2} px.`);\nconsole.log("With quotes: ${kiteY - floor}");\n',
        },
        mode: "console",
      },
    },
    {
      id: "beams-and-caption",
      title: "Beams and caption",
      summary: "Shine two orange beams from the lamp and print how high it is.",
      kind: "practice",
      body: mdx("steps/13-beams-and-caption.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "shine-the-beams",
          text: 'Call `color("orange")`, then draw one beam from `(0, lampY)` to `(200, lampY + 40)` and another from `(0, lampY)` to `(-200, lampY + 40)`.',
          checks: [
            pen(
              "linesConnect",
              [FIRST.rightBeam],
              "A beam should run from the middle of the lamp to the right edge of the picture, rising 40 on the way.",
            ),
            pen(
              "linesConnect",
              [FIRST.leftBeam],
              "A second beam should run from the middle of the lamp to the left edge, rising 40 on the way.",
            ),
            penOrder(
              [
                { fn: "color", args: ["orange"] },
                { fn: "goto", args: FIRST.rightBeam[1] },
              ],
              'Call color("orange") before you draw the beams.',
            ),
          ],
          hints: [
            "Each beam is the lift, go and lower pattern to the lamp's centre, then one goto to the edge.",
            "The pen draws from where it is. Lift it and go back to `(0, lampY)` before the second beam, or the second beam would start at the end of the first.",
            'color("______");\npenUp();\ngoto(0, _____);\npenDown();\ngoto(___, _____ + __);\npenUp();\ngoto(0, _____);\npenDown();\ngoto(____, _____ + __);',
          ],
        },
        {
          id: "print-the-caption",
          text: "At the end of the file, print `The lamp shines 200 px above the sea.` with a template literal that works out the height as `lampY - ground`.",
          checks: [
            {
              type: "output",
              mode: "equals",
              expected: FIRST.caption,
              message: "The console should show the caption with the lamp's height above the sea.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "template" },
              message:
                "Build the caption with a template literal (backticks), so the number comes from your variables.",
            },
          ],
          hints: [
            "One console.log call, with backticks around the text.",
            "Inside a [template literal](/reference/template-literal), `${...}` is replaced by the value of what is inside it, and that can be a sum. See the Text from numbers step.",
            "console.log(`The lamp shines ${_____ - ______} px above the sea.`);",
          ],
        },
      ],
      filesAfter: files("after/beams-and-caption"),
    },
    {
      id: "one-change-everywhere",
      title: "One change, everywhere",
      summary: "When every size comes from a few names, changing one number redraws the lot.",
      kind: "concept",
      body: mdx("steps/14-one-change-everywhere.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, circle } from "hoist/pen";\n\nconst size = 60;\n\npenUp();\ngoto(-size, -size);\npenDown();\ngoto(size, -size);\ngoto(size, size);\ngoto(-size, size);\ngoto(-size, -size);\n\npenUp();\ngoto(0, 0);\npenDown();\ncircle(size / 2);\n\nconsole.log(`The square is ${size * 2} px wide.`);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "taller-tower",
      title: "A taller tower",
      summary: "Change two numbers and watch every part of the lighthouse follow.",
      kind: "practice",
      body: mdx("steps/15-taller-tower.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "grow-the-lighthouse",
          text: "Change `towerWidth` to `72` and `towerHeight` to `200` in the lines near the top. Change nothing else.",
          checks: [
            {
              type: "value",
              name: "towerWidth",
              expected: 72,
              message: "`towerWidth` should be 72.",
            },
            {
              type: "value",
              name: "towerHeight",
              expected: 200,
              message: "`towerHeight` should be 200.",
            },
            pen(
              "linesConnect",
              [TALLER.outline],
              "The tower's outline should grow with the new numbers. If it stayed the same size, look for a corner you typed as a number.",
            ),
            pen(
              "linesConnect",
              [TALLER.highStripe],
              "The stripes should move up and widen with the tower. If one stayed where it was, check how `band` and `stripeY` are worked out.",
            ),
            pen(
              "circlesAt",
              [[TALLER.lamp], TALLER.lampRadius],
              "The lamp should sit on top of the taller tower and grow with its width.",
            ),
            pen(
              "linesConnect",
              [TALLER.roof],
              "The roof should sit on top of the lamp, as wide as the new tower.",
            ),
            pen(
              "linesConnect",
              [TALLER.rightBeam],
              "The beams should start from the lamp's new centre.",
            ),
            {
              type: "output",
              mode: "equals",
              expected: TALLER.caption,
              message: "The caption should give the lamp's new height above the sea.",
            },
          ],
          hints: [
            "Only two numbers change, both near the top of the file. Run the program and compare the picture with the one before.",
            "If a part of the picture does not move, that part uses a number typed by hand instead of a [variable](/reference/variable) worked out from the three at the top. Find it and replace the number with the sum it stands for.",
            "const towerWidth = __;\nconst towerHeight = ___;",
          ],
        },
      ],
      filesAfter: files("after/taller-tower"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Errors, variables, sums, let and template literals, in one lighthouse.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your lighthouse further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a third stripe by moving `stripeY` up again, and make each band an eighth of the tower instead of a quarter.",
    "Draw a door at the foot of the tower, worked out from `towerWidth` and `ground`, and fill it dark brown.",
    "Add a `beamRise` constant for the 40, and a second pair of beams that rise twice as much.",
  ],
});
