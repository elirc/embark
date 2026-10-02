import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const CHECK = [
  "function check(label, actual, expected) {",
  "  if (actual === expected) {",
  "    console.log(`pass: ${label}`);",
  "  } else {",
  "    console.log(`FAIL: ${label}, got ${actual}`);",
  "  }",
  "}",
];

const celsius = (formula: string, freezing: string) =>
  js(
    ...CHECK,
    "",
    "function toFahrenheit(c) {",
    `  return ${formula};`,
    "}",
    "",
    `check("freezing", toFahrenheit(0), ${freezing});`,
    'check("boiling", toFahrenheit(100), 212);',
    'check("same both ways", toFahrenheit(-40), -40);',
  );

const SCORE_START = [
  "// Before: an impure version that changes an outer variable.",
  "// let score = 0;",
  "// function addPoints(points) {",
  "//   score = score + points;",
  "//   return score;",
  "// }",
  "",
];
const SCORE_USE = [
  "",
  "const afterFirst = withPoints(0, 5);",
  "const afterSecond = withPoints(afterFirst, 5);",
  "console.log(afterFirst, afterSecond);",
];

const STARS_LOOP = ["", "for (let row = 1; row <= 4; row++) {", "  console.log(stars(row));", "}"];

const FORMAT_TAIL = [
  "",
  "const label = formatTime(125);",
  "console.log(`Cooking time: ${label}`);",
];

export default defineLesson({
  slug: "pure-functions",
  track: "functions",
  title: "Pure functions and side effects",
  summary:
    "Tell pure functions from ones with side effects, keep the work in pure functions that are easy to test, and put printing and drawing at the edges.",
  minutes: 25,
  access: "pro",
  concepts: ["functions", "pure-functions", "side-effects", "return-values", "testing"],
  glossary: ["pure-function", "side-effect"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-pure-or-not.mdx"),
      example: {
        files: {
          "main.js": js(
            "function area(width, height) {",
            "  return width * height;",
            "}",
            "console.log(area(3, 4));",
            "console.log(area(3, 4));",
            "",
            "let visits = 0;",
            "function visit() {",
            "  visits = visits + 1;",
            "  return `Visit number ${visits}`;",
            "}",
            "console.log(visit());",
            "console.log(visit());",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-are-pure",
        type: "choice",
        prompt: "Use the two rules: same input, same output, and no side effects.",
        question: {
          id: "pure-functions-which-are-pure",
          prompt: "Which of these functions are pure? Choose every one that is.",
          multi: true,
          options: [
            {
              id: "a",
              text: "`function half(n) { return n / 2; }`",
              explanation: "Pure. It reads only its parameter and returns a value.",
            },
            {
              id: "b",
              text: "`function logHalf(n) { console.log(n / 2); }`",
              explanation: "Not pure. Printing is a side effect, and it returns nothing.",
            },
            {
              id: "c",
              text: '`function shout(text) { return text.toUpperCase() + "!"; }`',
              explanation:
                "Pure. String methods give back a new string and leave the original alone.",
            },
            {
              id: "d",
              text: "`function add(n) { total = total + n; return total; }`",
              explanation:
                "Not pure. It changes the outer variable total, so the same call gives a new answer each time.",
            },
            {
              id: "e",
              text: "`function roll() { return Math.floor(Math.random() * 6) + 1; }`",
              explanation:
                "Not pure. It changes nothing, but the same call can return a different number every time.",
            },
          ],
          correct: ["a", "c"],
        },
        hints: [
          "Check each function against both rules. Breaking either one makes it impure.",
          "Printing, drawing and changing an outer variable are side effects. Using `Math.random` breaks the same-input-same-output rule. See the section on pure or not and [pure function](/reference/pure-function).",
          "Two of the five are pure: the ones that only use their parameters and `return`.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "with-points",
        type: "code",
        prompt:
          "The comment at the top shows an impure `addPoints` that changes an outer `score`. Write a pure version instead: `withPoints(score, points)` takes the current score and the points, and **returns** the new score without changing anything outside. The lines at the bottom use it and should print `5 10`.",
        mode: "console",
        starter: {
          "main.js": js(...SCORE_START, "// Write withPoints(score, points) here.", ...SCORE_USE),
        },
        solution: {
          "main.js": js(
            ...SCORE_START,
            "// Write withPoints(score, points) here.",
            "function withPoints(score, points) {",
            "  return score + points;",
            "}",
            ...SCORE_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "let total = 0;",
            "function withPoints(score, points) {",
            "  total = total + points;",
            "  return total;",
            "}",
            ...SCORE_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "withPoints",
            args: [10, 5],
            expected: 15,
            message: "withPoints(10, 5) should return the score after adding the points.",
          },
          {
            type: "call",
            fn: "withPoints",
            args: [10, 5],
            expected: 15,
            message:
              "Calling withPoints again with the same arguments should give the same answer.",
          },
          {
            type: "call",
            fn: "withPoints",
            args: [0, 3],
            expected: 3,
            message:
              "withPoints should work from the score it is given, not from an earlier total.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "5 10",
            message:
              "The console should show the score after the first and the second five points.",
          },
        ],
        hints: [
          "Everything `withPoints` needs arrives as a parameter. It does not need any variable outside.",
          "A pure function only returns. Add the two parameters and `return` the sum; do not assign to anything. See the section on pure or not and [side effect](/reference/side-effect).",
          "function withPoints(score, points) {\n  return _____ + ______;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-easy-to-test.mdx"),
      example: {
        files: {
          "main.js": js(
            ...CHECK,
            "",
            "function initials(first, last) {",
            "  return `${first[0]}.${last[0]}.`;",
            "}",
            "",
            'check("two names", initials("Grace", "Hopper"), "G.H.");',
            'check("same again", initials("Grace", "Hopper"), "G.H.");',
            'check("short names", initials("Al", "Bo"), "A.B.");',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bonus-predict",
        type: "predict",
        prompt:
          "`score` is not pure: it changes the outer `bonus` every time it runs. Read the program and type the three lines it prints. Then run it to check.",
        mode: "console",
        starter: {
          "main.js": js(
            "let bonus = 1;",
            "function score(points) {",
            "  bonus = bonus * 2;",
            "  return points + bonus;",
            "}",
            "console.log(score(10));",
            "console.log(score(10));",
            "console.log(bonus);",
          ),
        },
        solution: {
          "main.js": js(
            "let bonus = 1;",
            "function score(points) {",
            "  bonus = bonus * 2;",
            "  return points + bonus;",
            "}",
            "console.log(score(10));",
            "console.log(score(10));",
            "console.log(bonus);",
          ),
        },
        answer: "12\n14\n4",
        wrongAnswer: "12\n12\n1",
        hints: [
          "Keep track of `bonus` on paper. It starts at 1, and each call changes it before the sum.",
          "The side effect happens first: `bonus` doubles, then the sum uses the new value. The change stays after the call. See the section on pure or not and [side effect](/reference/side-effect).",
          "1_\n1_\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "format-time-returns",
        type: "fix",
        prompt:
          "`formatTime(minutes)` should work out a label such as `2 h 5 min`, so that the program prints `Cooking time: 2 h 5 min`. Instead it prints two lines, and the second says `undefined`. Fix `formatTime` so that it is pure: no printing inside, just the answer handed back.",
        mode: "console",
        starter: {
          "main.js": js(
            "function formatTime(minutes) {",
            "  const hours = Math.floor(minutes / 60);",
            "  const rest = minutes % 60;",
            "  console.log(`${hours} h ${rest} min`);",
            "}",
            ...FORMAT_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function formatTime(minutes) {",
            "  const hours = Math.floor(minutes / 60);",
            "  const rest = minutes % 60;",
            "  return `${hours} h ${rest} min`;",
            "}",
            ...FORMAT_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "formatTime",
            args: [125],
            expected: "2 h 5 min",
            message: "formatTime(125) should give back the label as text.",
          },
          {
            type: "call",
            fn: "formatTime",
            args: [60],
            expected: "1 h 0 min",
            message: "formatTime(60) should give back a label with 0 minutes.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Cooking time: 2 h 5 min",
            message: "The console should show one line: the cooking time with its label.",
          },
        ],
        hints: [
          "Where does the label go: back to the caller, or straight to the console?",
          "`console.log` prints and gives back `undefined`. To hand a value to the caller, use `return`. See the section on easy to test and [return value](/reference/return-value).",
          "______ `${hours} h ${rest} min`;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stars-pure",
        type: "code",
        prompt:
          "Write a pure function `stars(n)` that **returns** a string of `n` stars, such as `***` for 3, and an empty string for 0. Build the string with a loop. It must not print anything: the loop at the bottom does the printing, and should show a triangle of 4 rows.",
        mode: "console",
        starter: {
          "main.js": js("// Write stars(n) here. It returns a string.", "", ...STARS_LOOP),
        },
        solution: {
          "main.js": js(
            "// Write stars(n) here. It returns a string.",
            "function stars(n) {",
            '  let line = "";',
            "  for (let i = 0; i < n; i++) {",
            '    line = line + "*";',
            "  }",
            "  return line;",
            "}",
            ...STARS_LOOP,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function stars(n) {",
            '  let line = "";',
            "  for (let i = 0; i < n; i++) {",
            '    line = line + "*";',
            "  }",
            "  console.log(line);",
            "}",
            ...STARS_LOOP,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "stars",
            args: [3],
            expected: "***",
            message: "stars(3) should return a string of three stars.",
          },
          {
            type: "call",
            fn: "stars",
            args: [0],
            expected: "",
            message: "stars(0) should return an empty string.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "*\n**\n***\n****",
            message:
              "The console should show a triangle of 4 rows, printed only by the loop at the bottom.",
          },
        ],
        hints: [
          "Start with an empty string and add one star per turn of a loop. Then hand the string back.",
          'Use `let` for the string, `line = line + "*"` inside the loop, and `return` after it. No `console.log` inside the function. See the section on pure or not and [pure function](/reference/pure-function).',
          'function stars(n) {\n  let line = "";\n  for (let i = 0; i < _; i++) {\n    line = ____ + "*";\n  }\n  ______ line;\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "test-fahrenheit",
        type: "blanks",
        prompt:
          "`check` tests a pure function: it compares what a call returns with what you expect. Fill in the formula for `toFahrenheit(c)`, which multiplies by 9, divides by 5 and adds 32, and the expected value for the freezing point of water. When both are right, all three tests print `pass`.",
        mode: "console",
        starter: { "main.js": celsius("{{formula}}", "{{freezing}}") },
        solution: { "main.js": celsius("c * 9 / 5 + 32", "32") },
        blanks: [
          {
            id: "formula",
            answer: "c * 9 / 5 + 32",
            accept: ["(c * 9) / 5 + 32", "32 + c * 9 / 5", "c / 5 * 9 + 32"],
          },
          { id: "freezing", answer: "32" },
        ],
        wrongExample: { "main.js": celsius("c * 9 / 5 + 32", "0") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "pass: freezing\npass: boiling\npass: same both ways",
            message: "All three tests should print pass.",
          },
          {
            type: "call",
            fn: "toFahrenheit",
            args: [37],
            expected: 98.6,
            tolerance: 0.000001,
            message: "toFahrenheit should convert any temperature, such as 37 degrees.",
          },
        ],
        hints: [
          "One blank is the body of the conversion, written with `c`. The other is a number: what is 0 degrees Celsius in Fahrenheit?",
          "The formula uses only the parameter, so the function is pure and gives the same answer for the same input. Water freezes at 0 degrees Celsius, which is 32 degrees Fahrenheit. See the section on easy to test and [pure function](/reference/pure-function).",
          'return c * _ / _ + __;\ncheck("freezing", toFahrenheit(0), __);',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "pure-functions-rules",
      prompt: "Which pair of rules makes a function pure?",
      options: [
        {
          id: "a",
          text: "Same input gives the same output, and no side effects",
          explanation: "Right. Both rules must hold.",
        },
        {
          id: "b",
          text: "It has a name and a return statement",
          explanation:
            "No. A named function with return can still print or change outer variables.",
        },
        {
          id: "c",
          text: "It is short and has no loops",
          explanation: "No. A pure function can be long and use loops, as stars(n) does.",
        },
        {
          id: "d",
          text: "It is written as an arrow function",
          explanation: "No. The way you write a function says nothing about whether it is pure.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pure-functions-side-effect",
      prompt: "Which of these is a side effect?",
      options: [
        {
          id: "a",
          text: "Calling `move(50)` to draw a line",
          explanation: "Right. Drawing changes the canvas, which is outside the function.",
        },
        {
          id: "b",
          text: "Returning `width * height`",
          explanation: "No. Returning a value is a function's normal output, not a side effect.",
        },
        {
          id: "c",
          text: "Reading a parameter",
          explanation: "No. Parameters are the function's own inputs.",
        },
        {
          id: "d",
          text: "Declaring a `const` inside the function",
          explanation:
            "No. A local variable lives and dies inside the call; nothing outside sees it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pure-functions-testing",
      prompt: "Why are pure functions easy to test?",
      options: [
        {
          id: "a",
          text: "You call them with an input and compare the return value; nothing else can change the result",
          explanation:
            "Right. No setup, no outer state, and the result never depends on test order.",
        },
        {
          id: "b",
          text: "They never have bugs",
          explanation: "No. They can be wrong, but a test finds it quickly and reliably.",
        },
        {
          id: "c",
          text: "They print their answers, so you can read them",
          explanation: "No. Printing is a side effect. Pure functions return their answers.",
        },
        {
          id: "d",
          text: "JavaScript tests them for you",
          explanation: "No. You still write the tests, like the check helper in this lesson.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pure-functions-log-instead",
      prompt:
        "A function works out a price and prints it with `console.log` instead of returning it. What does a caller get when it stores the call's result?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: "Right. Without a return statement a function gives back undefined.",
        },
        {
          id: "b",
          text: "The price",
          explanation: "No. The price went to the console, not back to the caller.",
        },
        {
          id: "c",
          text: "The text that was printed",
          explanation:
            "No. console.log itself returns undefined, and the function returns nothing.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Storing undefined is allowed. The mistake shows up later, quietly.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pure-functions-structure",
      prompt: "What is a good way to organise a program that prints or draws?",
      options: [
        {
          id: "a",
          text: "Work things out in pure functions, and print or draw in a few clear places",
          explanation:
            "Right. A pure core with side effects at the edges is easy to test and read.",
        },
        {
          id: "b",
          text: "Avoid side effects completely",
          explanation:
            "No. Then the program could not show anything. Keep side effects, but in known places.",
        },
        {
          id: "c",
          text: "Put a console.log in every function",
          explanation:
            "No. That mixes side effects into every function and makes them harder to test.",
        },
        {
          id: "d",
          text: "Keep all values in variables at the top of the file",
          explanation:
            "No. Outer variables that every function changes make results depend on call order.",
        },
      ],
      correct: ["a"],
    },
  ],
});
