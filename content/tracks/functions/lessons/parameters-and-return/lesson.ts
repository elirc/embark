import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "parameters-and-return",
  track: "functions",
  title: "Parameters and return values",
  summary:
    "Give functions input through parameters, hand results back with return, and tell returning a value apart from printing it.",
  minutes: 30,
  access: "pro",
  concepts: ["functions", "parameters", "arguments", "return-values", "early-return"],
  glossary: ["parameter", "argument", "return-statement", "return-value", "early-return"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-parameters.mdx"),
      example: {
        files: {
          "main.js":
            'function greet(name) {\n  console.log(`Hello, ${name}!`);\n}\n\ngreet("Ada");\ngreet("Lin");\n\nfunction describePet(name, kind) {\n  console.log(`${name} is a ${kind}.`);\n}\n\ndescribePet("Miso", "cat");\ndescribePet("cat", "Miso");\n\ngreet();\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "any-polygon",
        type: "code",
        prompt:
          "Declare `drawPolygon(sides, length)`. Its body uses a loop that runs `sides` times; each pass moves `length` and turns `360 / sides` degrees. Then call it three times in a row, with sides of 70: a triangle (3 sides), a square (4) and a hexagon (6).",
        mode: "canvas",
        starter: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\n// Declare drawPolygon(sides, length) here.\n\ncolor("purple");\n// Call it for 3, 4 and 6 sides, each side 70 long.\n',
        },
        solution: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\n// Declare drawPolygon(sides, length) here.\nfunction drawPolygon(sides, length) {\n  for (let i = 0; i < sides; i++) {\n    move(length);\n    turn(360 / sides);\n  }\n}\n\ncolor("purple");\n// Call it for 3, 4 and 6 sides, each side 70 long.\ndrawPolygon(3, 70);\ndrawPolygon(4, 70);\ndrawPolygon(6, 70);\n',
        },
        wrongExample: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\nfunction drawPolygon(sides, length) {\n  for (let i = 0; i < sides; i++) {\n    move(length);\n    turn(90);\n  }\n}\n\ncolor("purple");\ndrawPolygon(3, 70);\ndrawPolygon(4, 70);\ndrawPolygon(6, 70);\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "drawPolygon", kind: "function" },
            message: "Declare a function called drawPolygon.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 13,
            message:
              "The pen should draw 13 lines: three for the triangle, four for the square and six for the hexagon.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "turn", args: [120] },
              { fn: "turn", args: [90] },
              { fn: "turn", args: [60] },
            ],
            message:
              "At every corner, each shape should turn 360 divided by its own number of sides.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [{ fn: "move", args: [70] }],
            message: "Every side should be 70 long, the length passed in the calls.",
          },
        ],
        hints: [
          "Inside the body, use the parameters instead of fixed numbers: the loop runs `sides` times and each line is `length` long.",
          "Each call fills the parameters with its arguments, in order, so `drawPolygon(3, 70)` runs the body with `sides` as 3 and `length` as 70. See the section on parameters and [parameter](/reference/parameter).",
          "function drawPolygon(sides, length) {\n  for (let i = 0; i < _____; i++) {\n    move(______);\n    turn(___ / _____);\n  }\n}\n\ndrawPolygon(_, 70);\ndrawPolygon(_, 70);\ndrawPolygon(_, 70);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-return.mdx"),
      example: {
        files: {
          "main.js":
            'function double(n) {\n  return n * 2;\n}\n\nconst result = double(21);\nconsole.log(result);\nconsole.log(double(5) + double(1));\n\nfunction shout(text) {\n  console.log(text.toUpperCase());\n}\n\nconst answer = shout("hi");\nconsole.log(answer);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rectangle-area",
        type: "code",
        prompt:
          "Declare `rectangleArea(width, height)` so that it **returns** the area of a rectangle: the width times the height. Do not print inside the function. The last line already prints what the call gives back.",
        mode: "console",
        starter: {
          "main.js": "// Declare rectangleArea here.\n\nconsole.log(rectangleArea(3, 4));\n",
        },
        solution: {
          "main.js":
            "// Declare rectangleArea here.\nfunction rectangleArea(width, height) {\n  return width * height;\n}\n\nconsole.log(rectangleArea(3, 4));\n",
        },
        wrongExample: {
          "main.js":
            "function rectangleArea(width, height) {\n  console.log(width * height);\n}\n\nconsole.log(rectangleArea(3, 4));\n",
        },
        checks: [
          {
            type: "call",
            fn: "rectangleArea",
            args: [3, 4],
            expected: 12,
            message: "rectangleArea(3, 4) should give back the area as a number.",
          },
          {
            type: "call",
            fn: "rectangleArea",
            args: [2.5, 10],
            expected: 25,
            message: "rectangleArea should return the width times the height for any two numbers.",
          },
          {
            type: "call",
            fn: "rectangleArea",
            args: [0, 8],
            expected: 0,
            message: "A rectangle with no width has an area of 0.",
          },
        ],
        hints: [
          "Which keyword hands a value back to the code that called the function?",
          "`console.log` only shows a value; `return value;` gives it back, and the call is replaced by it. See the section on return and [return statement](/reference/return-statement).",
          "function rectangleArea(width, height) {\n  ______ _____ * ______;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "after-return",
        type: "predict",
        prompt:
          "Pick what this program prints. Watch the line after `return` in `addOne`, and notice that `addTwo` has no `return` at all. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'function addOne(n) {\n  return n + 1;\n  console.log("never printed");\n}\n\nfunction addTwo(n) {\n  const sum = n + 2;\n}\n\nconsole.log(addOne(4));\nconsole.log(addTwo(4));\n',
        },
        solution: {
          "main.js":
            'function addOne(n) {\n  return n + 1;\n  console.log("never printed");\n}\n\nfunction addTwo(n) {\n  const sum = n + 2;\n}\n\nconsole.log(addOne(4));\nconsole.log(addTwo(4));\n',
        },
        answer: "5\nundefined",
        answerMode: "choose",
        options: ["5\nundefined", "5\n6", "5\nnever printed\nundefined", "never printed\n5\n6"],
        wrongAnswer: "5\n6",
        hints: [
          "Take the two calls one at a time. What does each function hand back?",
          "`return` stops the function at once, and a function that never reaches a `return` gives back `undefined`, even if it worked something out. See the section on return and [return value](/reference/return-value).",
          "5\nu________",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-early-return.mdx"),
      example: {
        files: {
          "main.js":
            'function describeTemperature(celsius) {\n  if (celsius < 10) {\n    return "cold";\n  }\n  if (celsius < 22) {\n    return "mild";\n  }\n  return "hot";\n}\n\nconsole.log(describeTemperature(5));\nconsole.log(describeTemperature(10));\nconsole.log(describeTemperature(15));\nconsole.log(describeTemperature(30));\n\nfunction hoursToMinutes(hours) {\n  return hours * 60;\n}\n\nfunction minutesToSeconds(minutes) {\n  return minutes * 60;\n}\n\nconsole.log(minutesToSeconds(hoursToMinutes(2)));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ticket-price",
        type: "code",
        prompt:
          "A museum charges by age. Children under 5 go free (price `0`), visitors under 18 pay `4`, and everyone else pays `9`. Declare `ticketPrice(age)` that returns the right price as a number, with an early `return` for each case.",
        mode: "console",
        starter: {
          "main.js":
            "// Declare ticketPrice(age) here.\n\nconsole.log(ticketPrice(3), ticketPrice(12), ticketPrice(30));\n",
        },
        solution: {
          "main.js":
            "// Declare ticketPrice(age) here.\nfunction ticketPrice(age) {\n  if (age < 5) {\n    return 0;\n  }\n  if (age < 18) {\n    return 4;\n  }\n  return 9;\n}\n\nconsole.log(ticketPrice(3), ticketPrice(12), ticketPrice(30));\n",
        },
        wrongExample: {
          "main.js":
            "function ticketPrice(age) {\n  if (age <= 5) {\n    return 0;\n  }\n  if (age < 18) {\n    return 4;\n  }\n  return 9;\n}\n\nconsole.log(ticketPrice(3), ticketPrice(12), ticketPrice(30));\n",
        },
        checks: [
          {
            type: "call",
            fn: "ticketPrice",
            args: [3],
            expected: 0,
            message: "A three-year-old should go free.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [12],
            expected: 4,
            message: "A twelve-year-old should pay the price for visitors under 18.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [40],
            expected: 9,
            message: "An adult should pay the full price.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [5],
            expected: 4,
            message:
              "A visitor aged exactly 5 is not under 5, so they should pay the price for visitors under 18.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [18],
            expected: 9,
            message:
              "A visitor aged exactly 18 is not under 18, so they should pay the full price.",
          },
        ],
        hints: [
          "Test the youngest group first. Once a `return` runs, the rest of the body is skipped.",
          "Each `if` can end the call with `return price;`, and the last line handles everyone left. Check the boundaries: is 5 under 5? See the section on early returns and [early return](/reference/early-return).",
          "function ticketPrice(age) {\n  if (age < _) {\n    return _;\n  }\n  if (age < __) {\n    return _;\n  }\n  return _;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "average-prints",
        type: "fix",
        prompt:
          "`average` should give back the average of its two numbers, so that the last line prints `Average: 8`. Instead the console shows `8` and then `Average: undefined`. Fix the function so that it returns the value instead of printing it.",
        mode: "console",
        starter: {
          "main.js":
            'function average(a, b) {\n  const sum = a + b;\n  console.log(sum / 2);\n}\n\nconst result = average(6, 10);\nconsole.log("Average:", result);\n',
        },
        solution: {
          "main.js":
            'function average(a, b) {\n  const sum = a + b;\n  return sum / 2;\n}\n\nconst result = average(6, 10);\nconsole.log("Average:", result);\n',
        },
        checks: [
          {
            type: "call",
            fn: "average",
            args: [6, 10],
            expected: 8,
            message: "average(6, 10) should give back the average as a number.",
          },
          {
            type: "call",
            fn: "average",
            args: [3, 4],
            expected: 3.5,
            message: "average should return half the sum for any two numbers.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Average: 8",
            message: "The console should show only the labelled average.",
          },
        ],
        hints: [
          "The function works out the right number. What does it do with it?",
          "Printing shows a value but hands back nothing, so the call is replaced by `undefined`. See the section on return and [return statement](/reference/return-statement).",
          "function average(a, b) {\n  const sum = a + b;\n  ______ sum / 2;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "which-is-the-parameter",
      prompt:
        'A program has `function greet(name) { ... }` and later `greet("Ada");`. Which is the parameter?',
      options: [
        {
          id: "a",
          text: "`name`",
          explanation:
            "Right. Parameters are the names in the declaration. They are filled when the function is called.",
        },
        {
          id: "b",
          text: '`"Ada"`',
          explanation: 'No. "Ada" is the argument: the value written in the call.',
        },
        {
          id: "c",
          text: "`greet`",
          explanation: "No. That is the function's name.",
        },
        {
          id: "d",
          text: "There is no parameter",
          explanation: "No. Any name between the declaration's brackets is a parameter.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "no-return",
      prompt:
        "A function's body prints a value but never reaches a `return`. What does a call to it give back?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: "Right. Without a `return`, the call is replaced by undefined.",
        },
        {
          id: "b",
          text: "The value it printed",
          explanation: "No. Printing shows a value to a person; it does not hand it back.",
        },
        {
          id: "c",
          text: "`0`",
          explanation: "No. JavaScript does not invent a number. The call gives back undefined.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Leaving out `return` is allowed; the result is undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "lines-after-return",
      prompt: "What happens to the lines after a `return` that runs?",
      options: [
        {
          id: "a",
          text: "They never run, because `return` ends the call",
          explanation: "Right. The function stops at once and the call is replaced by the value.",
        },
        {
          id: "b",
          text: "They run after the value is handed back",
          explanation: "No. Once `return` runs, nothing else in that call runs.",
        },
        {
          id: "c",
          text: "They run first, then the value is returned",
          explanation: "No. Lines run in order, and the `return` comes before them.",
        },
        {
          id: "d",
          text: "They cause a SyntaxError",
          explanation: "No. They are allowed. They just cannot be reached.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "add-two-calls",
      prompt: "With `function triple(n) { return n * 3; }`, what is `triple(2) + triple(1)`?",
      options: [
        {
          id: "a",
          text: "`9`",
          explanation: "Right. The calls are replaced by 6 and 3, which add to 9.",
        },
        {
          id: "b",
          text: "`63`",
          explanation: "No. The return values are numbers, so `+` adds rather than joins.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. triple returns a value, so each call is replaced by a number.",
        },
        {
          id: "d",
          text: "`3`",
          explanation: "No. Each call runs on its own: 2 times 3, then 1 times 3, then the sum.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "missing-argument",
      prompt: "With `function second(a, b) { return b; }`, what does `second(1)` give back?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation:
            "Right. Only one argument was passed, so the parameter `b` was never filled.",
        },
        {
          id: "b",
          text: "`1`",
          explanation: "No. The first argument fills the first parameter, `a`, not `b`.",
        },
        {
          id: "c",
          text: "A ReferenceError",
          explanation: "No. `b` exists as a parameter; it just holds undefined.",
        },
        {
          id: "d",
          text: "`0`",
          explanation: "No. A missing argument is undefined, not 0.",
        },
      ],
      correct: ["a"],
    },
  ],
});
