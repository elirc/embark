import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "calling-functions",
  track: "first-steps",
  title: "Calling functions and passing arguments",
  summary:
    "Call built-in functions, use what they return, pass arguments in the right order, nest calls, convert between types and call functions imported from a library.",
  minutes: 30,
  access: "free",
  concepts: ["function-calls", "arguments", "return-values", "math-helpers", "imports"],
  glossary: [
    "function-call",
    "built-in-function",
    "return-value",
    "parameter",
    "type-conversion",
    "library",
    "import",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-calls-and-return-values.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(Math.max(3, 11, 7));\nconsole.log(Math.min(3, 11, 7));\nconsole.log(Math.abs(-4));\n\nconst best = Math.max(14, 23, 19);\nconsole.log("Best:", best);\nconsole.log("Twice the best:", Math.max(14, 23, 19) * 2);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "best-score",
        type: "code",
        prompt:
          "Three days of scores are stored in variables. Declare a `const` called `best` that holds the largest of the three, using `Math.max` and the three variables. Then print `Best: 23` using `best`.",
        mode: "console",
        starter: {
          "main.js":
            "const monday = 14;\nconst tuesday = 23;\nconst wednesday = 19;\n// Find the best score with Math.max, then print it.\n",
        },
        solution: {
          "main.js":
            'const monday = 14;\nconst tuesday = 23;\nconst wednesday = 19;\n// Find the best score with Math.max, then print it.\nconst best = Math.max(monday, tuesday, wednesday);\nconsole.log("Best:", best);\n',
        },
        wrongExample: {
          "main.js":
            'const monday = 14;\nconst tuesday = 23;\nconst wednesday = 19;\nconst best = Math.max(monday, wednesday);\nconsole.log("Best:", best);\n',
        },
        checks: [
          {
            type: "value",
            name: "best",
            expected: 23,
            message: "best should hold the largest of the three scores.",
          },
          {
            type: "noHardcode",
            name: "best",
            mustDeriveFrom: ["monday", "tuesday", "wednesday"],
            message:
              "Work best out from the three score variables, so it follows them when they change.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Best: 23",
            message: "The console should show the label and the best score.",
          },
        ],
        hints: [
          "Math.max takes any number of arguments. Which values should it compare?",
          "A call is replaced by its return value, so you can store it: `const name = someCall(...)`. Separate the arguments with commas. See the first section and [return value](/reference/return-value).",
          'const best = Math.max(______, _______, _________);\nconsole.log("Best:", ____);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-arguments-and-nesting.mdx"),
      example: {
        files: {
          "main.js":
            'console.log("Lantern".slice(0, 4));\nconsole.log("Lantern".slice(4, 0));\nconsole.log(Number("42") + 1, String(42) + 1);\nconst price = 4.567;\nconsole.log(price.toFixed(2));\nconsole.log(Math.round(Math.max(2.4, 7.8)));\nconsole.log(console.log("printed first"));\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "inside-out",
        type: "predict",
        prompt:
          "Read each line from the inside out: the innermost call first. Type the four lines the program prints, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'console.log(Math.round(2.5));\nconsole.log(Math.max(4, Math.min(9, 6)));\nconsole.log(Number("7") + 3);\nconsole.log(String(7) + 3);\n',
        },
        solution: {
          "main.js":
            'console.log(Math.round(2.5));\nconsole.log(Math.max(4, Math.min(9, 6)));\nconsole.log(Number("7") + 3);\nconsole.log(String(7) + 3);\n',
        },
        answer: "3\n6\n10\n73",
        wrongAnswer: "2\n9\n10\n10",
        hints: [
          "On the second line, work out `Math.min(9, 6)` before anything else.",
          "The inner call's return value becomes an argument of the outer call. `Number` gives a number and `String` gives a string, and `+` with a string joins. See the section on arguments and nesting, and [type conversion](/reference/type-conversion).",
          "_\n_\n1_\n7_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "add-the-orders",
        type: "blanks",
        prompt:
          "Two order sizes were typed into a form, so they arrived as strings. Fill in both blanks with a function that converts them, so that the program adds them and prints `Total: 42`.",
        mode: "console",
        starter: {
          "main.js":
            'const first = "40"; // typed into a form, so it is text\nconst second = "2";\nconst total = {{a}}(first) + {{b}}(second);\nconsole.log("Total:", total);\n',
        },
        solution: {
          "main.js":
            'const first = "40"; // typed into a form, so it is text\nconst second = "2";\nconst total = Number(first) + Number(second);\nconsole.log("Total:", total);\n',
        },
        blanks: [
          { id: "a", answer: "Number" },
          { id: "b", answer: "Number" },
        ],
        wrongExample: {
          "main.js":
            'const first = "40"; // typed into a form, so it is text\nconst second = "2";\nconst total = String(first) + String(second);\nconsole.log("Total:", total);\n',
        },
        checks: [
          {
            type: "value",
            name: "total",
            expected: 42,
            message: "total should be the sum of the two orders, as a number.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Total: 42",
            message: "The console should show the label and the sum.",
          },
        ],
        hints: [
          "Right now both values are strings, so `+` would join them. What turns a string into a number?",
          "`Number(text)` returns the number written in the text. With two numbers, `+` adds. See the section on arguments and nesting, and [type conversion](/reference/type-conversion).",
          "const total = N_____(first) + N_____(second);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-functions-from-a-library.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\ncolor("teal");\nmove(80);\nturn(90);\nmove(80);\nturn(90);\nmove(80);\nturn(90);\nmove(80);\n',
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "finish-the-triangle",
        type: "fix",
        prompt:
          "This program should draw a triangle on the canvas: three lines of 100 steps, with a turn of 120 degrees between them. It draws one line and then stops with an error. Fix the bug, changing as little as you can.",
        mode: "canvas",
        starter: {
          "main.js":
            'import { move } from "hoist/pen";\n\nmove(100);\nturn(120);\nmove(100);\nturn(120);\nmove(100);\n',
        },
        solution: {
          "main.js":
            'import { move, turn } from "hoist/pen";\n\nmove(100);\nturn(120);\nmove(100);\nturn(120);\nmove(100);\n',
        },
        wrongExample: {
          "main.js": 'import { move } from "hoist/pen";\n\nmove(100);\nmove(100);\nmove(100);\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 3,
            message: "The pen should draw three lines.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            predicate: "drawsClosedShape",
            args: [3],
            message: "The three lines should join up into a closed triangle.",
          },
        ],
        hints: [
          "Read the error message: which name does JavaScript not know?",
          "Every library function you call must be listed in the import line, separated by commas. See the section on functions from a library and [import](/reference/import).",
          'import { move, ____ } from "hoist/pen";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "target-rings",
        type: "code",
        prompt:
          "Draw a target on the canvas. After the `color` call, call `circle` three times, once for each ring, with the radii `20`, `40` and `60`, in that order. `circle(radius)` takes one argument.",
        mode: "canvas",
        starter: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\ncolor("crimson");\n// Draw the three rings below.\n',
        },
        solution: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\ncolor("crimson");\n// Draw the three rings below.\ncircle(20);\ncircle(40);\ncircle(60);\n',
        },
        wrongExample: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\ncolor("crimson");\ncircle(20, 40, 60);\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "circle",
            exactly: 3,
            message: "The pen should draw three circles, one per ring.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "circle", args: [20] },
              { fn: "circle", args: [40] },
              { fn: "circle", args: [60] },
            ],
            message: "The rings should have the radii 20, 40 and 60, in that order.",
          },
        ],
        hints: [
          "One call draws one circle. How many calls do you need?",
          "`circle` takes a single argument, the radius. Each ring is its own call, on its own line. See the section on functions from a library and [function call](/reference/function-call).",
          "circle(__);\ncircle(__);\ncircle(__);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-a-return-value-is",
      prompt: "What is a return value?",
      options: [
        {
          id: "a",
          text: "The value a function call gives back to the code that called it",
          explanation:
            "Right. The call is replaced by this value, so you can store, print or calculate with it.",
        },
        {
          id: "b",
          text: "The value you put inside the brackets",
          explanation: "No. That is an argument: it goes in. The return value comes out.",
        },
        {
          id: "c",
          text: "The number of the line the call is on",
          explanation: "No. A return value is a result, not a position in the code.",
        },
        {
          id: "d",
          text: "Whatever the function prints",
          explanation:
            "No. Printing is something a function can do. Returning hands a value back; console.log returns undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "math-max-result",
      prompt: "What does `Math.max(2, 9, 4)` give back?",
      options: [
        {
          id: "a",
          text: "`9`",
          explanation: "Right. Math.max returns the largest of its arguments.",
        },
        {
          id: "b",
          text: "`2`",
          explanation: "No. That is the smallest, which Math.min would return.",
        },
        {
          id: "c",
          text: "`15`",
          explanation: "No. Math.max does not add; it picks the largest.",
        },
        {
          id: "d",
          text: "`3`",
          explanation: "No. 3 is how many arguments there are, not the largest one.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-call-first",
      prompt: "In `console.log(Math.round(4.6));`, which call runs first?",
      options: [
        {
          id: "a",
          text: "`Math.round`",
          explanation:
            "Right. Nested calls run from the inside out. Its return value, 5, is then passed to console.log.",
        },
        {
          id: "b",
          text: "`console.log`",
          explanation:
            "No. console.log needs its argument first, so the inner call runs before it.",
        },
        {
          id: "c",
          text: "Both at the same time",
          explanation: "No. JavaScript runs one call at a time, inner first.",
        },
        {
          id: "d",
          text: "Neither, because calls cannot be nested",
          explanation: "No. Any call can be an argument of another call.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "converting-text",
      prompt: 'What does `Number("40") + Number("2")` give?',
      options: [
        {
          id: "a",
          text: "`42`",
          explanation: "Right. Both strings become numbers, so + adds them.",
        },
        {
          id: "b",
          text: '`"402"`',
          explanation: 'No. That is what "40" + "2" gives without converting.',
        },
        {
          id: "c",
          text: "`NaN`",
          explanation: "No. Both strings hold valid numbers, so the conversion works.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Number is a built-in function and these are valid arguments.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-import-does",
      prompt: 'What does `import { move } from "hoist/pen";` do?',
      options: [
        {
          id: "a",
          text: "It brings the move function from the hoist/pen library into your file so you can call it",
          explanation: "Right. After the import, move(…) works like any other function.",
        },
        {
          id: "b",
          text: "It draws a line",
          explanation: "No. Nothing is drawn until you call move with an argument.",
        },
        {
          id: "c",
          text: "It moves the pen to the top of the canvas",
          explanation: "No. An import only makes names available; it does not run them.",
        },
        {
          id: "d",
          text: "It creates a new function called move",
          explanation: "No. move already exists in the library. The import lets your file use it.",
        },
      ],
      correct: ["a"],
    },
  ],
});
