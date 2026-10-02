import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "function-expressions-and-arrows",
  track: "functions",
  title: "Function expressions and arrows",
  summary:
    "Store functions in variables as function expressions, write short arrow functions with expression or block bodies, and see how hoisting makes declarations different.",
  minutes: 25,
  access: "pro",
  concepts: ["function-expressions", "arrow-functions", "hoisting", "functions"],
  glossary: ["function-expression", "arrow-function", "hoisting"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-functions-are-values.mdx"),
      example: {
        files: {
          "main.js":
            "console.log(halve(10)); // works: declarations are hoisted\n\nfunction halve(n) {\n  return n / 2;\n}\n\nconst double = function (n) {\n  return n * 2;\n};\n\nconsole.log(double(8));\nconsole.log(typeof double);\n\nconst twice = double;\nconsole.log(twice(21));\n",
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "to-minutes",
        type: "code",
        prompt:
          "Store a function expression in a `const` called `toMinutes`. It takes `hours` and returns the number of minutes in that many hours. Use the `function` keyword for this one; arrows come next.",
        mode: "console",
        starter: {
          "main.js":
            "// Store a function expression in toMinutes here.\n\nconsole.log(toMinutes(2));\n",
        },
        solution: {
          "main.js":
            "// Store a function expression in toMinutes here.\nconst toMinutes = function (hours) {\n  return hours * 60;\n};\n\nconsole.log(toMinutes(2));\n",
        },
        wrongExample: {
          "main.js":
            "function toMinutes(hours) {\n  return hours * 60;\n}\n\nconsole.log(toMinutes(2));\n",
        },
        checks: [
          {
            type: "call",
            fn: "toMinutes",
            args: [2],
            expected: 120,
            message: "toMinutes(2) should return the number of minutes in two hours.",
          },
          {
            type: "call",
            fn: "toMinutes",
            args: [1.5],
            expected: 90,
            message: "toMinutes should work for any number of hours, including halves.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "toMinutes", kind: "const" },
            message: "Store the function in a const called toMinutes.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "toMinutes", kind: "function" },
            message: "Write the stored function with the function keyword.",
          },
        ],
        hints: [
          "Start with `const toMinutes =`, then write a function with no name of its own.",
          "A function expression is `function (parameters) { body }` used as a value, and the statement ends with a semicolon. See the section on functions as values and [function expression](/reference/function-expression).",
          "const toMinutes = ________ (hours) {\n  return _____ * __;\n};",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-arrow-functions.mdx"),
      example: {
        files: {
          "main.js":
            'const double = (n) => n * 2;\nconst add = (a, b) => a + b;\nconst greet = () => "Hello!";\n\nconst classify = (n) => {\n  if (n % 2 === 0) {\n    return "even";\n  }\n  return "odd";\n};\n\nconst broken = (a, b) => {\n  a + b;\n};\n\nconsole.log(double(4), add(2, 3), greet());\nconsole.log(classify(7), classify(10));\nconsole.log(broken(2, 3));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "perimeter-arrow",
        type: "code",
        prompt:
          "Write `perimeter` as an arrow function with an expression body. It takes `width` and `height` and returns the distance around a rectangle: twice the sum of the two.",
        mode: "console",
        starter: {
          "main.js":
            "// Write the perimeter arrow function here.\n\nconsole.log(perimeter(3, 4));\n",
        },
        solution: {
          "main.js":
            "// Write the perimeter arrow function here.\nconst perimeter = (width, height) => 2 * (width + height);\n\nconsole.log(perimeter(3, 4));\n",
        },
        wrongExample: {
          "main.js":
            "const perimeter = (width, height) => {\n  2 * (width + height);\n};\n\nconsole.log(perimeter(3, 4));\n",
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "perimeter", kind: "arrow" },
            message: "Write perimeter as an arrow function stored in a const.",
          },
          {
            type: "call",
            fn: "perimeter",
            args: [3, 4],
            expected: 14,
            message: "perimeter(3, 4) should return the distance around a 3 by 4 rectangle.",
          },
          {
            type: "call",
            fn: "perimeter",
            args: [10, 0.5],
            expected: 21,
            message: "perimeter should return twice the sum of width and height for any numbers.",
          },
        ],
        hints: [
          "The parameters go in brackets before `=>`, and the calculation goes straight after it.",
          "An expression body has no braces and returns its value by itself. With braces you would need `return`. See the section on arrow functions and [arrow function](/reference/arrow-function).",
          "const perimeter = (_____, ______) => _ * (_____ + ______);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-half",
        type: "choice",
        prompt: "Read each version carefully, braces and all, before you choose.",
        question: {
          id: "which-half",
          prompt:
            "Which version of `half` returns half of its argument, so that `half(10)` is `5`?",
          options: [
            {
              id: "a",
              text: "`const half = (n) => { n / 2 };`",
              explanation:
                "No. The braces make a block body, and a block body needs `return`. This version gives back undefined.",
            },
            {
              id: "b",
              text: "`const half = (n) => n / 2;`",
              explanation:
                "Right. An expression body returns its value without `return`, so `half(10)` is 5.",
            },
            {
              id: "c",
              text: "`const half = (n) => { return; n / 2; };`",
              explanation:
                "No. A bare `return;` hands back undefined at once, and the line after it never runs.",
            },
            {
              id: "d",
              text: "`const half = (n) => return n / 2;`",
              explanation:
                "No. `return` cannot come straight after the arrow, so this is a SyntaxError. Without braces, write only the expression.",
            },
          ],
          correct: ["b"],
        },
        hints: [
          "For each option, ask: does it have braces? If so, does it reach a `return` with a value?",
          "An expression body (no braces) returns automatically; a block body (braces) returns only through `return value;`. See the section on arrow functions and [arrow function](/reference/arrow-function).",
          "The answer has no braces and no `return`.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "hoisted-or-not",
        type: "predict",
        prompt:
          "Both functions are called before the lines where they are written. One is a declaration and one is an arrow function in a `const`. Type what the program prints, including any error line, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            "console.log(add(2, 3));\nconsole.log(times(2, 3));\n\nfunction add(a, b) {\n  return a + b;\n}\n\nconst times = (a, b) => a * b;\n",
        },
        solution: {
          "main.js":
            "console.log(add(2, 3));\nconsole.log(times(2, 3));\n\nfunction add(a, b) {\n  return a + b;\n}\n\nconst times = (a, b) => a * b;\n",
        },
        answer: "5\nReferenceError: Cannot access 'times' before initialization",
        wrongAnswer: "5\n6",
        hints: [
          "Which of the two functions exists before its own line runs?",
          "Function declarations are hoisted. A `const` has no value until the program reaches its line, and using it earlier stops the program with a ReferenceError. See the section on functions as values and [hoisting](/reference/hoisting).",
          "_\nReferenceError: Cannot access '_____' before initialization",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "needs-a-block",
        type: "fix",
        prompt:
          "`describeScore` should return `pass` for scores of 50 or more and `try again` otherwise. It was written as an arrow function with an expression body, but its body is made of statements, so the program stops with a SyntaxError before anything runs. Turn the body into a block body.",
        mode: "console",
        starter: {
          "main.js":
            'const describeScore = (score) =>\n  if (score >= 50) {\n    return "pass";\n  }\n  return "try again";\n\nconsole.log(describeScore(70));\nconsole.log(describeScore(20));\n',
        },
        solution: {
          "main.js":
            'const describeScore = (score) => {\n  if (score >= 50) {\n    return "pass";\n  }\n  return "try again";\n};\n\nconsole.log(describeScore(70));\nconsole.log(describeScore(20));\n',
        },
        checks: [
          {
            type: "call",
            fn: "describeScore",
            args: [70],
            expected: "pass",
            message: "describeScore(70) should return pass.",
          },
          {
            type: "call",
            fn: "describeScore",
            args: [50],
            expected: "pass",
            message: "A score of exactly 50 should also pass.",
          },
          {
            type: "call",
            fn: "describeScore",
            args: [20],
            expected: "try again",
            message: "describeScore(20) should return try again.",
          },
        ],
        hints: [
          "An `if` statement cannot sit straight after `=>`. What wraps several statements into one body?",
          "A block body is a pair of curly braces after the arrow; the `const` statement then ends with `};`. See the section on arrow functions and [arrow function](/reference/arrow-function).",
          'const describeScore = (score) => _\n  if (score >= 50) {\n    return "pass";\n  }\n  return "try again";\n_;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "long-word-arrow",
        type: "code",
        prompt:
          "Rewrite the declaration of `isLongWord` as an arrow function stored in a `const` with the same name. It should still return `true` for words longer than 6 characters and `false` for the rest. Keep the two calls below it.",
        mode: "console",
        starter: {
          "main.js":
            'function isLongWord(word) {\n  return word.length > 6;\n}\n\nconsole.log(isLongWord("lantern"));\nconsole.log(isLongWord("pen"));\n',
        },
        solution: {
          "main.js":
            'const isLongWord = (word) => word.length > 6;\n\nconsole.log(isLongWord("lantern"));\nconsole.log(isLongWord("pen"));\n',
        },
        wrongExample: {
          "main.js":
            'const isLongWord = function (word) {\n  return word.length > 6;\n};\n\nconsole.log(isLongWord("lantern"));\nconsole.log(isLongWord("pen"));\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "isLongWord", kind: "arrow" },
            message: "isLongWord should be an arrow function stored in a const.",
          },
          {
            type: "call",
            fn: "isLongWord",
            args: ["lantern"],
            expected: true,
            message: "isLongWord should return true for a seven-letter word.",
          },
          {
            type: "call",
            fn: "isLongWord",
            args: ["pen"],
            expected: false,
            message: "isLongWord should return false for a short word.",
          },
          {
            type: "call",
            fn: "isLongWord",
            args: ["ladder"],
            expected: false,
            message:
              "A word of exactly 6 characters is not longer than 6, so it should give false.",
          },
        ],
        hints: [
          "The body is a single expression, so the arrow function fits on one line.",
          "Drop the keyword and the name, store the function in `const isLongWord`, and put `=>` between the parameter and the expression. See the section on arrow functions and [arrow function](/reference/arrow-function).",
          "const isLongWord = (____) => ____.______ > _;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "arrow-result",
      prompt: "What does `const triple = (n) => n * 3;` return for `triple(4)`?",
      options: [
        {
          id: "a",
          text: "`12`",
          explanation: "Right. An expression body returns its value automatically.",
        },
        {
          id: "b",
          text: "`undefined`",
          explanation: "No. Without braces, the arrow function returns the expression's value.",
        },
        {
          id: "c",
          text: "`n * 3`",
          explanation: "No. The expression is worked out with n as 4, giving a number.",
        },
        {
          id: "d",
          text: "A SyntaxError",
          explanation: "No. This is a valid arrow function with one parameter.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "braces-no-return",
      prompt: "What does `const sum = (a, b) => { a + b };` give back for `sum(1, 2)`?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation:
            "Right. The braces make a block body, which returns nothing without `return`.",
        },
        {
          id: "b",
          text: "`3`",
          explanation: "No. The sum is worked out but never returned.",
        },
        {
          id: "c",
          text: '`"12"`',
          explanation: "No. These are numbers, and the result is not returned anyway.",
        },
        {
          id: "d",
          text: "A ReferenceError",
          explanation: "No. The code runs without errors; it just returns undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "call-before-line",
      prompt: "Which kind of function can you call on a line above the one where it is written?",
      options: [
        {
          id: "a",
          text: "A function declaration, because declarations are hoisted",
          explanation: "Right. JavaScript sets up declarations before running the first line.",
        },
        {
          id: "b",
          text: "An arrow function stored in a `const`",
          explanation:
            "No. The const has no value until its line runs, so an earlier call is a ReferenceError.",
        },
        {
          id: "c",
          text: "A function expression stored in a `const`",
          explanation: "No. Like an arrow in a const, it only exists once its line has run.",
        },
        {
          id: "d",
          text: "Any function at all",
          explanation: "No. Only function declarations are hoisted with their body.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "no-parameters",
      prompt: "Which line is a valid arrow function with no parameters?",
      options: [
        {
          id: "a",
          text: '`const hello = () => "hi";`',
          explanation: "Right. With no parameters, the empty brackets stay.",
        },
        {
          id: "b",
          text: '`const hello = => "hi";`',
          explanation: "No. The brackets cannot be left out when there are no parameters.",
        },
        {
          id: "c",
          text: '`const hello() => "hi";`',
          explanation: "No. The brackets belong after the `=`, as part of the function.",
        },
        {
          id: "d",
          text: '`const hello = function => "hi";`',
          explanation: "No. An arrow function does not use the `function` keyword.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "copy-a-function",
      prompt: "After `const double = (n) => n * 2;`, what does `const twice = double;` do?",
      options: [
        {
          id: "a",
          text: "Stores the same function under a second name, so `twice(5)` is `10`",
          explanation:
            "Right. Functions are values; without brackets, `double` is the function itself.",
        },
        {
          id: "b",
          text: "Calls double and stores its result",
          explanation: "No. There are no brackets after `double`, so nothing is called.",
        },
        {
          id: "c",
          text: "Stores `undefined`, because no argument was passed",
          explanation: "No. The function is not called, so no argument is needed.",
        },
        {
          id: "d",
          text: "Causes an error, because functions cannot be copied",
          explanation: "No. A function can be stored in as many variables as you like.",
        },
      ],
      correct: ["a"],
    },
  ],
});
