import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the two-line title comment locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 2 }];

/** The Lantern's five stars, in drawing order. */
const STARS: [number, number][] = [
  [0, 110],
  [70, 40],
  [40, -60],
  [-40, -60],
  [-70, 40],
];

export default defineProject({
  slug: "constellation-map",
  track: "first-steps",
  title: "Constellation map",
  pitch:
    "Draw a star chart of an invented constellation, the Lantern, using nothing but function calls. You will import a drawing pen, place five stars with coordinates, join them with lines, add an emblem and colours, and finish with a caption in the console. Every call you add changes the picture, so you can see exactly what each line of code does.",
  minutes: 150,
  access: "free",
  concepts: ["imports", "function-calls", "arguments", "statement-order", "coordinates"],
  prerequisites: ["first-steps/printing"],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a star chart drawn entirely with code.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Imports, function calls, arguments and the order of statements.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished chart and see its three parts.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "meet-the-pen",
      title: "Meet the pen",
      summary: "Import move and turn from hoist/pen and draw your first lines.",
      kind: "concept",
      body: mdx("steps/04-meet-the-pen.mdx"),
      example: {
        files: {
          "main.js": 'import { move, turn } from "hoist/pen";\n\nmove(60);\nturn(90);\nmove(60);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "first-lines",
      title: "The first lines",
      summary: "Import the pen and draw the first two lines of the emblem.",
      kind: "practice",
      body: mdx("steps/05-first-lines.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "import-the-pen",
          text: 'Import `move` and `turn` from `"hoist/pen"`, then call `move(40)` to draw the first line.',
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [{ fn: "move", args: [40] }],
              message: "The pen should draw a line 40 steps long.",
            },
          ],
          hints: [
            "You need two lines of code: an import, then a call.",
            'An import names the functions you want and the library they come from, as in the "Meet the pen" step. A call is the function name followed by round brackets with the argument inside.',
            'import { ____, ____ } from "hoist/pen";\n\n____(40);',
          ],
        },
        {
          id: "second-line",
          text: "After the first line, call `turn(144)`, then `move(40)` again to draw the second line.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "move", args: [40] },
                { fn: "turn", args: [144] },
                { fn: "move", args: [40] },
              ],
              message:
                "After the first line, the pen should turn 144 degrees and then draw a second line of 40 steps.",
            },
          ],
          hints: [
            "The order matters: turn first, then move.",
            "turn changes the direction the pen faces without drawing. The next move then draws in the new direction.",
            "move(40);\nturn(___);\nmove(__);",
          ],
        },
      ],
      filesAfter: files("after/first-lines"),
    },
    {
      id: "order-matters",
      title: "Order matters",
      summary: "Calls run from top to bottom, and shapes are patterns of repeated calls.",
      kind: "concept",
      body: mdx("steps/06-order-matters.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn } from "hoist/pen";\n\n// A triangle: three lines, three turns of 120 degrees.\nmove(60);\nturn(120);\nmove(60);\nturn(120);\nmove(60);\nturn(120);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "finish-the-emblem",
      title: "Finish the emblem",
      summary: "Repeat the pattern until the five-pointed star closes.",
      kind: "practice",
      body: mdx("steps/07-finish-the-emblem.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "five-points",
          text: "Keep alternating `move(40)` and `turn(144)` until the pen has drawn five lines and turned five times.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              countOf: "move",
              exactly: 5,
              message:
                "A five-pointed star has exactly five lines, so the pen should move five times.",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "drawsClosedShape",
              args: [5],
              message:
                "The five lines should join up, ending exactly where the first line started.",
            },
          ],
          hints: [
            "Count your move calls and your turn calls. You need five of each.",
            "Each point of the star is the same pair of calls, one after the other. The Order matters step shows how repeating a pair builds a shape.",
            "move(40);\nturn(144);\n// ... the same pair ___ more times",
          ],
        },
      ],
      filesAfter: files("after/finish-the-emblem"),
    },
    {
      id: "coordinates",
      title: "Coordinates",
      summary: "Send the pen to a point with goto, and lift it to move without drawing.",
      kind: "concept",
      body: mdx("steps/08-coordinates.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto } from "hoist/pen";\n\npenUp();\ngoto(-100, 0);\npenDown();\ngoto(100, 0);\n\npenUp();\ngoto(0, -100);\npenDown();\ngoto(0, 100);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "place-the-emblem",
      title: "Place the emblem",
      summary: "Move the emblem to the top-left corner without drawing a stray line.",
      kind: "practice",
      body: mdx("steps/09-place-the-emblem.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "move-the-emblem",
          text: "Before the emblem's first line, lift the pen, go to `(-170, 150)` and put the pen back down.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "travelsWithPenUp",
              args: [-170, 150],
              message:
                "The pen should be lifted on its way to (-170, 150), so no line is drawn there.",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "goto", args: [-170, 150] },
                { fn: "penDown" },
                { fn: "move", args: [40] },
              ],
              message:
                "After reaching the corner, the pen should go down and then start the emblem's first line.",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "drawsClosedShape",
              args: [5],
              message: "The emblem should still be a closed five-pointed star.",
            },
          ],
          hints: [
            "Three new calls go before the first move(40). Do not forget to import them.",
            "penUp() stops the pen drawing, goto(x, y) jumps to a point, and penDown() starts drawing again. The Coordinates step shows the pattern.",
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\npenUp();\ngoto(____, ___);\npenDown();',
          ],
        },
      ],
      filesAfter: files("after/place-the-emblem"),
    },
    {
      id: "circles",
      title: "Circles",
      summary: "Draw a circle of any size around the pen's position.",
      kind: "concept",
      body: mdx("steps/10-circles.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto, circle } from "hoist/pen";\n\ncircle(20);\n\npenUp();\ngoto(80, 0);\npenDown();\ncircle(10);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "mark-the-stars",
      title: "Mark the stars",
      summary: "Place the five stars of the Lantern as small circles.",
      kind: "practice",
      body: mdx("steps/11-mark-the-stars.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "first-star",
          text: "Lift the pen, go to `(0, 110)`, put the pen down and draw the top star with `circle(6)`.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "circlesAt",
              args: [[[0, 110]], 6],
              message: "There should be a circle of radius 6 centred on (0, 110).",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "travelsWithPenUp",
              args: [0, 110],
              message: "Lift the pen before going to the star, so no stray line leads to it.",
            },
          ],
          hints: [
            "It is the same lift, go, lower pattern you used for the emblem, followed by a circle.",
            "circle(radius) draws around the pen's current position, so the pen must be at the star first. Remember to import circle.",
            "penUp();\ngoto(_, ___);\npenDown();\ncircle(_);",
          ],
        },
        {
          id: "all-stars",
          text: "Mark the other four stars the same way, at `(70, 40)`, `(40, -60)`, `(-40, -60)` and `(-70, 40)`.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "circlesAt",
              args: [STARS, 6],
              message: "Every star in the table needs a circle of radius 6 at its position.",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              countOf: "circle",
              exactly: 5,
              message: "The Lantern has exactly five stars, so draw exactly five circles.",
            },
          ],
          hints: [
            "Repeat the four lines you wrote for the top star, once for each of the other stars.",
            "goto takes x first, then y. Check each pair against the table, including the minus signs.",
            "penUp();\ngoto(__, __);\npenDown();\ncircle(6);\n// ... and three more stars",
          ],
        },
      ],
      filesAfter: files("after/mark-the-stars"),
    },
    {
      id: "joining-points",
      title: "Joining points",
      summary: "With the pen down, a chain of goto calls draws a chain of lines.",
      kind: "concept",
      body: mdx("steps/12-joining-points.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto } from "hoist/pen";\n\npenUp();\ngoto(-60, -40);\npenDown();\ngoto(60, -40);\ngoto(0, 60);\ngoto(-60, -40);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "connect-the-stars",
      title: "Connect the stars",
      summary: "Draw the outline of the Lantern from star to star.",
      kind: "practice",
      body: mdx("steps/13-connect-the-stars.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-the-outline",
          text: "With the pen down, use `goto` to draw a line from star to star in order, around the shape and back to the left star.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "linesConnect",
              args: [[...STARS, STARS[0]]],
              message:
                "Lines should join each star to the next one, all the way around the Lantern.",
            },
          ],
          hints: [
            "The pen is already on the left star and already down. You only need goto calls.",
            "Each goto with the pen down draws a line from where the pen is to the new point. Visit every star, then return to where you started, as in the Joining points step.",
            "goto(0, 110);\ngoto(__, __);\ngoto(__, ___);\ngoto(___, ___);\ngoto(___, __);",
          ],
        },
      ],
      filesAfter: files("after/connect-the-stars"),
    },
    {
      id: "colour-and-width",
      title: "Colour and width",
      summary: "Set the colour and thickness of what the pen draws next.",
      kind: "concept",
      body: mdx("steps/14-colour-and-width.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, color, width } from "hoist/pen";\n\ncolor("crimson");\nwidth(4);\nmove(80);\nturn(90);\ncolor("teal");\nwidth(1);\nmove(80);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "colour-and-caption",
      title: "Colour and caption",
      summary: "Colour the stars and lines, then print a caption.",
      kind: "practice",
      body: mdx("steps/15-colour-and-caption.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "colour-the-chart",
          text: 'Call `color("goldenrod")` before the first star, and `color("steelblue")` with `width(2)` before the first line.',
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "color", args: ["goldenrod"] },
                { fn: "circle" },
                { fn: "color", args: ["steelblue"] },
                { fn: "goto", args: [0, 110] },
              ],
              message:
                'The stars should be drawn after color("goldenrod"), and the lines after color("steelblue").',
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "width", args: [2] },
                { fn: "goto", args: [0, 110] },
              ],
              message: "Call width(2) before the first line between the stars is drawn.",
            },
            {
              type: "helperCalls",
              helper: "hoist/pen",
              predicate: "usesAtLeastNColors",
              args: [3],
              message: "The emblem, the stars and the lines should each have their own colour.",
            },
          ],
          hints: [
            "Three new calls, placed in two different spots. Add color and width to the import too.",
            "color and width change everything drawn after them, so put each one just before the part it should change. See the Colour and width step.",
            'color("_________");\n// ... the stars ...\ncolor("_________");\nwidth(_);\n// ... the lines ...',
          ],
        },
        {
          id: "print-the-caption",
          text: "At the end of your program, print the caption `The Lantern: 5 stars` in the console.",
          checks: [
            {
              type: "output",
              mode: "equals",
              expected: "The Lantern: 5 stars",
              message: "The console should show the caption exactly as written.",
            },
          ],
          hints: [
            "Which function prints a line in the console?",
            "console.log prints its argument; text goes in quotes. You practised this in the printing lesson.",
            'console.log("The _______: _ _____");',
          ],
        },
      ],
      filesAfter: files("after/colour-and-caption"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Imports, calls, arguments and order, in one picture.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your star chart further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a second constellation of your own somewhere else on the chart, in its own colour.",
    "Show how bright each star is by giving brighter stars bigger circles.",
    "Print one caption line per star with console.log, giving its name and position.",
  ],
});
