import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "default-and-rest-parameters",
  track: "functions",
  title: "Default and rest parameters",
  summary:
    "Give parameters default values for missing arguments, and collect any number of arguments into a list with a rest parameter.",
  minutes: 25,
  access: "pro",
  concepts: ["default-parameters", "rest-parameters", "parameters", "arrays"],
  glossary: ["default-parameter", "rest-parameter", "array"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-default-parameters.mdx"),
      example: {
        files: {
          "main.js":
            'function greet(name = "friend", greeting = "Hello") {\n  return `${greeting}, ${name}!`;\n}\n\nconsole.log(greet("Ada", "Hi"));\nconsole.log(greet("Ada"));\nconsole.log(greet());\nconsole.log(greet(undefined, "Welcome"));\n\nfunction makeBox(width, height = width) {\n  return `${width} by ${height}`;\n}\n\nconsole.log(makeBox(4, 2));\nconsole.log(makeBox(5));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "format-distance",
        type: "code",
        prompt:
          'Declare `formatDistance(value, unit)` that returns the value and the unit with a space between them, such as `"300 m"`. Give `unit` the default `"km"`, so that `formatDistance(12)` returns `"12 km"`.',
        mode: "console",
        starter: {
          "main.js":
            '// Declare formatDistance(value, unit) here.\n\nconsole.log(formatDistance(12));\nconsole.log(formatDistance(300, "m"));\n',
        },
        solution: {
          "main.js":
            '// Declare formatDistance(value, unit) here.\nfunction formatDistance(value, unit = "km") {\n  return `${value} ${unit}`;\n}\n\nconsole.log(formatDistance(12));\nconsole.log(formatDistance(300, "m"));\n',
        },
        wrongExample: {
          "main.js":
            'function formatDistance(value, unit) {\n  return `${value} ${unit}`;\n}\n\nconsole.log(formatDistance(12));\nconsole.log(formatDistance(300, "m"));\n',
        },
        checks: [
          {
            type: "call",
            fn: "formatDistance",
            args: [300, "m"],
            expected: "300 m",
            message: "formatDistance should join the value and the unit it is given, with a space.",
          },
          {
            type: "call",
            fn: "formatDistance",
            args: [12],
            expected: "12 km",
            message: "When no unit is passed, formatDistance should use its default unit.",
          },
          {
            type: "call",
            fn: "formatDistance",
            args: [0],
            expected: "0 km",
            message:
              "A value of 0 is still a value: formatDistance(0) should show it with the default unit.",
          },
        ],
        hints: [
          "The body only joins two values. The default goes in the parameter list.",
          "Write `= value` after a parameter's name to give it a default. It is used when the argument is missing. See the section on default parameters and [default parameter](/reference/default-parameter).",
          "function formatDistance(value, unit = ____) {\n  return `${_____} ${____}`;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "when-defaults-apply",
        type: "predict",
        prompt:
          "`fill` has a default of 10. Four calls pass different things, or nothing. Type the four lines the program prints, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            "function fill(amount = 10) {\n  return amount;\n}\n\nconsole.log(fill());\nconsole.log(fill(undefined));\nconsole.log(fill(0));\nconsole.log(fill(null));\n",
        },
        solution: {
          "main.js":
            "function fill(amount = 10) {\n  return amount;\n}\n\nconsole.log(fill());\nconsole.log(fill(undefined));\nconsole.log(fill(0));\nconsole.log(fill(null));\n",
        },
        answer: "10\n10\n0\nnull",
        wrongAnswer: "10\n10\n10\n10",
        hints: [
          "For each call, ask: is the argument missing, or is it `undefined`?",
          "A default is used only for a missing or `undefined` argument. `0` and `null` are values, so they are used as given. See the section on default parameters and [default parameter](/reference/default-parameter).",
          "10\n__\n_\nn___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "square-defaults",
        type: "code",
        prompt:
          'Declare `drawSquare(size, shade)` with the defaults `50` for `size` and `"black"` for `shade`. The body sets the colour with `color(shade)` and then draws a square with sides of `size`. The two calls at the bottom should then draw a small black square and a bigger crimson one.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\n// Declare drawSquare(size, shade) here.\n\ndrawSquare();\ndrawSquare(90, "crimson");\n',
        },
        solution: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\n// Declare drawSquare(size, shade) here.\nfunction drawSquare(size = 50, shade = "black") {\n  color(shade);\n  for (let side = 0; side < 4; side++) {\n    move(size);\n    turn(90);\n  }\n}\n\ndrawSquare();\ndrawSquare(90, "crimson");\n',
        },
        wrongExample: {
          "main.js":
            'import { move, turn, color } from "hoist/pen";\n\nfunction drawSquare(size = 50, shade) {\n  color(shade);\n  for (let side = 0; side < 4; side++) {\n    move(size);\n    turn(90);\n  }\n}\n\ndrawSquare();\ndrawSquare(90, "crimson");\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 8,
            message: "The pen should draw two squares: eight lines in all.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "color", args: ["black"] },
              { fn: "move", args: [50] },
            ],
            message:
              "The first call passes no arguments, so it should draw in the default colour with the default size.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "color", args: ["crimson"] },
              { fn: "move", args: [90] },
            ],
            message: "The second call should draw in the colour and size it passes.",
          },
        ],
        hints: [
          "Both parameters need a default. The body is a colour call followed by the usual square loop.",
          "Each parameter gets its own `= value` in the list, separated by commas. Use the parameters, not fixed numbers, inside the body. See the section on default parameters and [default parameter](/reference/default-parameter).",
          "function drawSquare(size = __, shade = _______) {\n  color(_____);\n  for (let side = 0; side < 4; side++) {\n    move(____);\n    turn(90);\n  }\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-rest-parameters.mdx"),
      example: {
        files: {
          "main.js":
            'function countArgs(...values) {\n  return values.length;\n}\n\nconsole.log(countArgs("a", "b", "c"));\nconsole.log(countArgs());\n\nfunction total(...prices) {\n  let sum = 0;\n  for (let i = 0; i < prices.length; i++) {\n    sum = sum + prices[i];\n  }\n  return sum;\n}\n\nconsole.log(total(4, 6, 10));\nconsole.log(total());\n\nfunction announce(title, ...names) {\n  for (let i = 0; i < names.length; i++) {\n    console.log(`${title}: ${names[i]}`);\n  }\n}\n\nannounce("Winner", "Ada", "Lin");\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "total-points",
        type: "code",
        prompt:
          "Declare `totalPoints(...points)` that returns the sum of all its arguments, however many there are. Loop over the positions of `points` with a `for` loop. Called with no arguments, it should return `0`.",
        mode: "console",
        starter: {
          "main.js":
            "// Declare totalPoints(...points) here.\n\nconsole.log(totalPoints(2, 3, 5));\nconsole.log(totalPoints());\n",
        },
        solution: {
          "main.js":
            "// Declare totalPoints(...points) here.\nfunction totalPoints(...points) {\n  let sum = 0;\n  for (let i = 0; i < points.length; i++) {\n    sum = sum + points[i];\n  }\n  return sum;\n}\n\nconsole.log(totalPoints(2, 3, 5));\nconsole.log(totalPoints());\n",
        },
        wrongExample: {
          "main.js":
            "function totalPoints(points) {\n  let sum = 0;\n  for (let i = 0; i < points.length; i++) {\n    sum = sum + points[i];\n  }\n  return sum;\n}\n\nconsole.log(totalPoints(2, 3, 5));\n",
        },
        checks: [
          {
            type: "call",
            fn: "totalPoints",
            args: [2, 3, 5],
            expected: 10,
            message: "totalPoints(2, 3, 5) should return the sum of all three arguments.",
          },
          {
            type: "call",
            fn: "totalPoints",
            args: [7],
            expected: 7,
            message: "With a single argument, totalPoints should return that number.",
          },
          {
            type: "call",
            fn: "totalPoints",
            args: [],
            expected: 0,
            message: "With no arguments, totalPoints should return 0.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "..." },
            message: "Collect the arguments with a rest parameter.",
          },
        ],
        hints: [
          "Start a sum at 0, add each item of `points` inside a loop, and return the sum after the loop.",
          "The three dots gather every argument into a list: `points.length` is how many there are and `points[i]` reads one. See the section on rest parameters and [rest parameter](/reference/rest-parameter).",
          "function totalPoints(___points) {\n  let sum = 0;\n  for (let i = 0; i < points.______; i++) {\n    sum = sum + points[_];\n  }\n  return ___;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "average-of",
        type: "blanks",
        prompt:
          "Fill in the blanks so that `averageOf` takes any number of numbers and returns their average. With no numbers at all, it returns `0` instead of dividing by zero.",
        mode: "console",
        starter: {
          "main.js":
            "function averageOf({{rest}}) {\n  if (numbers.length === 0) {\n    return 0;\n  }\n  let sum = 0;\n  for (let i = 0; i < numbers.{{len}}; i++) {\n    sum = sum + numbers[{{index}}];\n  }\n  return sum / numbers.length;\n}\n\nconsole.log(averageOf(2, 4, 6));\nconsole.log(averageOf());\n",
        },
        solution: {
          "main.js":
            "function averageOf(...numbers) {\n  if (numbers.length === 0) {\n    return 0;\n  }\n  let sum = 0;\n  for (let i = 0; i < numbers.length; i++) {\n    sum = sum + numbers[i];\n  }\n  return sum / numbers.length;\n}\n\nconsole.log(averageOf(2, 4, 6));\nconsole.log(averageOf());\n",
        },
        blanks: [
          { id: "rest", answer: "...numbers" },
          { id: "len", answer: "length" },
          { id: "index", answer: "i" },
        ],
        wrongExample: {
          "main.js":
            "function averageOf(numbers) {\n  if (numbers.length === 0) {\n    return 0;\n  }\n  let sum = 0;\n  for (let i = 0; i < numbers.length; i++) {\n    sum = sum + numbers[i];\n  }\n  return sum / numbers.length;\n}\n\nconsole.log(averageOf(2, 4, 6));\nconsole.log(averageOf(5));\n",
        },
        checks: [
          {
            type: "call",
            fn: "averageOf",
            args: [2, 4, 6],
            expected: 4,
            message: "averageOf(2, 4, 6) should return the average of all three numbers.",
          },
          {
            type: "call",
            fn: "averageOf",
            args: [5],
            expected: 5,
            message: "The average of a single number is that number.",
          },
          {
            type: "call",
            fn: "averageOf",
            args: [],
            expected: 0,
            message: "With no numbers, averageOf should return 0.",
          },
        ],
        hints: [
          "The first blank must turn every argument into one list called `numbers`.",
          "A rest parameter is three dots and a name. A list has a `length`, and the loop reads one item per position with square brackets. See the section on rest parameters and [array](/reference/array).",
          "function averageOf(___numbers) {\n  ...\n  for (let i = 0; i < numbers.______; i++) {\n    sum = sum + numbers[_];\n  }",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rest-goes-last",
        type: "fix",
        prompt:
          "`report` should take a label followed by any number of numbers, and return the label and their sum, as in `Week: 15`. The program stops with a SyntaxError before anything runs. Fix the parameter list; the call at the bottom is correct.",
        mode: "console",
        starter: {
          "main.js":
            'function report(...numbers, label) {\n  let sum = 0;\n  for (let i = 0; i < numbers.length; i++) {\n    sum = sum + numbers[i];\n  }\n  return `${label}: ${sum}`;\n}\n\nconsole.log(report("Week", 3, 5, 7));\n',
        },
        solution: {
          "main.js":
            'function report(label, ...numbers) {\n  let sum = 0;\n  for (let i = 0; i < numbers.length; i++) {\n    sum = sum + numbers[i];\n  }\n  return `${label}: ${sum}`;\n}\n\nconsole.log(report("Week", 3, 5, 7));\n',
        },
        checks: [
          {
            type: "call",
            fn: "report",
            args: ["Week", 3, 5, 7],
            expected: "Week: 15",
            message: 'report("Week", 3, 5, 7) should return the label and the sum of the numbers.',
          },
          {
            type: "call",
            fn: "report",
            args: ["Empty"],
            expected: "Empty: 0",
            message: "With only a label, report should show a sum of 0.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Week: 15",
            message: "The program should run to the end and print the report line.",
          },
        ],
        hints: [
          "Read the error, then look at where the three dots sit in the parameter list.",
          "A rest parameter takes everything that is left, so it must be the last parameter. Ordinary parameters come first. See the section on rest parameters and [rest parameter](/reference/rest-parameter).",
          "function report(_____, ___numbers) {",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "default-and-zero",
      prompt: "With `function f(x = 5) { return x; }`, what does `f(0)` return?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation: "Right. 0 is a real argument, so the default is not used.",
        },
        {
          id: "b",
          text: "`5`",
          explanation: "No. The default is used only for a missing or undefined argument.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. The argument 0 fills x, so x is 0.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Passing 0 to a parameter with a default is fine.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "when-default-used",
      prompt: "When does JavaScript use a parameter's default value?",
      options: [
        {
          id: "a",
          text: "When the argument is missing or is `undefined`",
          explanation:
            "Right. Every other value, including 0, null and an empty string, is used as given.",
        },
        {
          id: "b",
          text: "Whenever the argument is 0 or an empty string",
          explanation: "No. Those are values, so they are used as given.",
        },
        {
          id: "c",
          text: "Only on the first call",
          explanation: "No. The default is worked out again on every call that needs it.",
        },
        {
          id: "d",
          text: "Always, ignoring the argument",
          explanation: "No. A given argument always wins over the default.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "rest-length",
      prompt:
        "With `function g(first, ...others) { return others.length; }`, what is `g(1, 2, 3)`?",
      options: [
        {
          id: "a",
          text: "`2`",
          explanation: "Right. 1 fills `first`, and the remaining two arguments go into `others`.",
        },
        {
          id: "b",
          text: "`3`",
          explanation: "No. The first argument fills `first`, so it is not in the rest list.",
        },
        {
          id: "c",
          text: "`1`",
          explanation: "No. Both arguments after the first go into the rest list.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. A rest parameter is always a list, and every list has a length.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "valid-rest",
      prompt: "Which parameter list is valid?",
      options: [
        {
          id: "a",
          text: "`(label, ...values)`",
          explanation: "Right. The rest parameter comes last and takes whatever is left.",
        },
        {
          id: "b",
          text: "`(...values, label)`",
          explanation: "No. A rest parameter must be the last one; this is a SyntaxError.",
        },
        {
          id: "c",
          text: "`(...first, ...second)`",
          explanation: "No. A function can have only one rest parameter.",
        },
        {
          id: "d",
          text: "`(label...)`",
          explanation: "No. The three dots go before the parameter's name.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "rest-no-arguments",
      prompt:
        "A function has the parameter `...items` and is called with no arguments. What is `items.length`?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation: "Right. The rest parameter is an empty list, so its length is 0.",
        },
        {
          id: "b",
          text: "`undefined`",
          explanation: "No. Unlike an ordinary parameter, a rest parameter is never undefined.",
        },
        {
          id: "c",
          text: "`1`",
          explanation: "No. No arguments were passed, so the list holds nothing.",
        },
        {
          id: "d",
          text: "An error, because the argument is missing",
          explanation: "No. Calling with no arguments is allowed; the list is simply empty.",
        },
      ],
      correct: ["a"],
    },
  ],
});
