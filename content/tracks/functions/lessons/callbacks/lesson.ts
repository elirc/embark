import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const REPEAT = [
  "function repeat(times, action) {",
  "  for (let i = 1; i <= times; i++) {",
  "    action(i);",
  "  }",
  "}",
];

export default defineLesson({
  slug: "callbacks",
  track: "functions",
  title: "Callbacks and higher-order functions",
  summary:
    "Treat functions as values: pass them to other functions as callbacks, and write higher-order functions that call them or return new ones.",
  minutes: 25,
  access: "pro",
  concepts: ["functions", "callbacks", "higher-order-functions", "arrow-functions", "loops"],
  glossary: ["callback", "higher-order-function"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-functions-are-values.mdx"),
      example: {
        files: {
          "main.js": js(
            "function sayHi(name) {",
            "  console.log(`Hi, ${name}!`);",
            "}",
            "const greet = sayHi; // no brackets: the function itself",
            'greet("Ana");',
            "",
            ...REPEAT,
            "repeat(3, (n) => console.log(`Round ${n}`));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "write-repeat",
        type: "code",
        prompt:
          "Write the higher-order function `repeat(times, action)`. It should call the callback `action` once for each count from 1 up to `times`, passing the count each time. The two calls at the bottom are already written: when `repeat` works they print `Lap 1`, `Lap 2`, `Lap 3`, then `Beep 1`, `Beep 2`.",
        mode: "console",
        starter: {
          "main.js": js(
            "// Write repeat(times, action) here.",
            "",
            "",
            "repeat(3, (lap) => console.log(`Lap ${lap}`));",
            "repeat(2, (n) => console.log(`Beep ${n}`));",
          ),
        },
        solution: {
          "main.js": js(
            "// Write repeat(times, action) here.",
            ...REPEAT,
            "",
            "repeat(3, (lap) => console.log(`Lap ${lap}`));",
            "repeat(2, (n) => console.log(`Beep ${n}`));",
          ),
        },
        wrongExample: {
          "main.js": js(
            "function repeat(times, action) {",
            "  for (let i = 0; i < times; i++) {",
            "    action(i);",
            "  }",
            "}",
            "",
            "repeat(3, (lap) => console.log(`Lap ${lap}`));",
            "repeat(2, (n) => console.log(`Beep ${n}`));",
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Lap 1\nLap 2\nLap 3\nBeep 1\nBeep 2",
            message:
              "The console should show three laps and then two beeps, each count starting at 1, one per line.",
          },
        ],
        hints: [
          "`repeat` needs a loop that runs `times` times, and inside the loop it calls `action` with the current count.",
          "`action` is a parameter that holds a function, so `action(i)` calls it. Start the count at 1 and keep going while it is at most `times`. See the section on functions as values and [callback](/reference/callback).",
          "function repeat(times, action) {\n  for (let i = _; i <= _____; i++) {\n    ______(i);\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cheer-not-called",
        type: "fix",
        prompt:
          "This program should print `Hip hip hooray number 1`, `2` and `3`, each on its own line. Instead it prints one line with `undefined` in it and then stops with `TypeError: action is not a function`. Fix the bug, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js": js(
            ...REPEAT,
            "",
            "function cheer(n) {",
            "  console.log(`Hip hip hooray number ${n}`);",
            "}",
            "",
            "repeat(3, cheer());",
          ),
        },
        solution: {
          "main.js": js(
            ...REPEAT,
            "",
            "function cheer(n) {",
            "  console.log(`Hip hip hooray number ${n}`);",
            "}",
            "",
            "repeat(3, cheer);",
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hip hip hooray number 1\nHip hip hooray number 2\nHip hip hooray number 3",
            message: "The console should show three cheers, numbered 1, 2 and 3, and nothing else.",
          },
        ],
        hints: [
          "Look at the last line. Is `cheer` being passed to `repeat`, or run straight away?",
          "Round brackets after a name call the function now. To hand the function over so `repeat` can call it later, write its name without brackets. See the section on functions as values and [callback](/reference/callback).",
          "repeat(3, _____);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-returning-functions.mdx"),
      example: {
        files: {
          "main.js": js(
            "function chain(first, second) {",
            "  return (value) => second(first(value));",
            "}",
            "const tidyShout = chain((t) => t.trim(), (t) => t.toUpperCase());",
            'console.log(tidyShout("  ready  "));',
            "",
            "function countWhere(text, test) {",
            "  let count = 0;",
            "  for (let i = 0; i < text.length; i++) {",
            "    if (test(text[i])) {",
            "      count++;",
            "    }",
            "  }",
            "  return count;",
            "}",
            'console.log(countWhere("banana", (ch) => ch === "a"));',
            'console.log(countWhere("hoist", (ch) => "aeiou".includes(ch)));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "write-twice",
        type: "code",
        prompt:
          "Write `twice(fn)`. It should **return a new function** that takes one value, calls `fn` on it, then calls `fn` again on that result, and returns the final answer. With it, `addTen` (made from `addFive`) turns `1` into `11`, and `excited` turns `Wow` into `Wow!!`.",
        mode: "console",
        starter: {
          "main.js": js(
            "// Write twice(fn) here. It returns a new function.",
            "",
            "",
            "const addFive = (n) => n + 5;",
            "const addTen = twice(addFive);",
            'const exclaim = (text) => text + "!";',
            "const excited = twice(exclaim);",
            "console.log(addTen(1));",
            'console.log(excited("Wow"));',
          ),
        },
        solution: {
          "main.js": js(
            "// Write twice(fn) here. It returns a new function.",
            "function twice(fn) {",
            "  return (value) => fn(fn(value));",
            "}",
            "",
            "const addFive = (n) => n + 5;",
            "const addTen = twice(addFive);",
            'const exclaim = (text) => text + "!";',
            "const excited = twice(exclaim);",
            "console.log(addTen(1));",
            'console.log(excited("Wow"));',
          ),
        },
        wrongExample: {
          "main.js": js(
            "function twice(fn) {",
            "  return (value) => fn(value);",
            "}",
            "",
            "const addFive = (n) => n + 5;",
            "const addTen = twice(addFive);",
            'const exclaim = (text) => text + "!";',
            "const excited = twice(exclaim);",
            "console.log(addTen(1));",
            'console.log(excited("Wow"));',
          ),
        },
        checks: [
          {
            type: "call",
            fn: "addTen",
            args: [1],
            expected: 11,
            message:
              "addTen, the function twice gives back for addFive, should add five two times.",
          },
          {
            type: "call",
            fn: "excited",
            args: ["Wow"],
            expected: "Wow!!",
            message: "excited, made by twice from exclaim, should add two exclamation marks.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "11\nWow!!",
            message: "The console should show the results of the two calls at the bottom.",
          },
        ],
        hints: [
          "`twice` itself does no adding. It builds a function and hands it back with `return`.",
          "Return an arrow function with one parameter. Inside it, call `fn` on the parameter, and call `fn` again on what that gives back. See the section on returning functions and [higher-order function](/reference/higher-order-function).",
          "function twice(fn) {\n  return (value) => __(__(value));\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "apply-to-each",
        type: "blanks",
        prompt:
          "`applyToEach(text, change)` builds a new string by passing every character of `text` to the callback `change` and joining what comes back. Fill in the two blanks so that the program prints `c*a*t*` and `D-O-G-`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function applyToEach(text, change) {",
            '  let result = "";',
            "  for (let i = 0; i < text.length; i++) {",
            "    result = result + {{call}};",
            "  }",
            "  return {{back}};",
            "}",
            "",
            'const stars = applyToEach("cat", (ch) => ch + "*");',
            'const dashes = applyToEach("dog", (ch) => ch.toUpperCase() + "-");',
            "console.log(stars);",
            "console.log(dashes);",
          ),
        },
        solution: {
          "main.js": js(
            "function applyToEach(text, change) {",
            '  let result = "";',
            "  for (let i = 0; i < text.length; i++) {",
            "    result = result + change(text[i]);",
            "  }",
            "  return result;",
            "}",
            "",
            'const stars = applyToEach("cat", (ch) => ch + "*");',
            'const dashes = applyToEach("dog", (ch) => ch.toUpperCase() + "-");',
            "console.log(stars);",
            "console.log(dashes);",
          ),
        },
        blanks: [
          { id: "call", answer: "change(text[i])" },
          { id: "back", answer: "result" },
        ],
        wrongExample: {
          "main.js": js(
            "function applyToEach(text, change) {",
            '  let result = "";',
            "  for (let i = 0; i < text.length; i++) {",
            "    result = result + change(text);",
            "  }",
            "  return result;",
            "}",
            "",
            'const stars = applyToEach("cat", (ch) => ch + "*");',
            'const dashes = applyToEach("dog", (ch) => ch.toUpperCase() + "-");',
            "console.log(stars);",
            "console.log(dashes);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "stars",
            expected: "c*a*t*",
            message: "stars should hold each letter of cat followed by a star.",
          },
          {
            type: "value",
            name: "dashes",
            expected: "D-O-G-",
            message: "dashes should hold each letter of dog in capitals, followed by a dash.",
          },
        ],
        hints: [
          "The loop visits one character at a time. What should happen to that one character?",
          "`text[i]` is the current character. Pass it to the callback and add what comes back to `result`. When the loop ends, give `result` back. See the section on returning functions and [callback](/reference/callback).",
          "result = result + ______(text[i]);\nreturn ______;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "apply-twice-predict",
        type: "predict",
        prompt:
          "Read the program and type the three lines it prints. Watch which function goes in as the callback each time, and work the innermost call out first. Then run it to check.",
        mode: "console",
        starter: {
          "main.js": js(
            "function applyTwice(fn, value) {",
            "  return fn(fn(value));",
            "}",
            "const double = (n) => n * 2;",
            "const addOne = (n) => n + 1;",
            "console.log(applyTwice(double, 3));",
            "console.log(applyTwice(addOne, 3));",
            "console.log(applyTwice(double, applyTwice(addOne, 0)));",
          ),
        },
        solution: {
          "main.js": js(
            "function applyTwice(fn, value) {",
            "  return fn(fn(value));",
            "}",
            "const double = (n) => n * 2;",
            "const addOne = (n) => n + 1;",
            "console.log(applyTwice(double, 3));",
            "console.log(applyTwice(addOne, 3));",
            "console.log(applyTwice(double, applyTwice(addOne, 0)));",
          ),
        },
        answer: "12\n5\n8",
        wrongAnswer: "6\n4\n4",
        hints: [
          "`applyTwice` runs the callback two times, feeding the first answer into the second call.",
          "`fn(fn(value))` works from the inside out: the inner call happens first. For the last line, work out `applyTwice(addOne, 0)` before anything else. See [higher-order function](/reference/higher-order-function).",
          "1_\n_\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "hexagon-with-repeat",
        type: "code",
        prompt:
          "Draw a hexagon with the pen using `repeat`. Call `repeat` with `6` and pass an **arrow function** as the callback. Inside the arrow function, move `60` and then turn `60`. Do not write `move` six times yourself: let `repeat` do the counting.",
        mode: "canvas",
        starter: {
          "main.js": js(
            'import { move, turn, color } from "hoist/pen";',
            "",
            ...REPEAT,
            "",
            'color("teal");',
            "// Draw the hexagon with repeat below.",
          ),
        },
        solution: {
          "main.js": js(
            'import { move, turn, color } from "hoist/pen";',
            "",
            ...REPEAT,
            "",
            'color("teal");',
            "// Draw the hexagon with repeat below.",
            "repeat(6, () => {",
            "  move(60);",
            "  turn(60);",
            "});",
          ),
        },
        wrongExample: {
          "main.js": js(
            'import { move, turn, color } from "hoist/pen";',
            "",
            ...REPEAT,
            "",
            'color("teal");',
            "repeat(6, () => {",
            "  move(60);",
            "});",
            "turn(60);",
          ),
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 6,
            message: "The pen should draw six sides.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            predicate: "drawsClosedShape",
            args: [6],
            message:
              "The six sides should join up into a closed hexagon, with a turn after each side.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "=>" },
            message: "Pass an arrow function to repeat as the callback.",
          },
        ],
        hints: [
          "The callback is the part that happens on every count: one side and one turn.",
          "Write the arrow function right inside the call: `repeat(6, () => { ... })`. Its body can hold two statements. See the section on functions as values and [callback](/reference/callback).",
          "repeat(_, () => {\n  move(__);\n  turn(__);\n});",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "callbacks-what-is-callback",
      prompt: "What is a callback?",
      options: [
        {
          id: "a",
          text: "A function passed to another function, which calls it later",
          explanation: "Right. The receiving function decides when to run it.",
        },
        {
          id: "b",
          text: "A function that calls itself",
          explanation:
            "No. That is recursion, a later lesson. A callback is handed to someone else.",
        },
        {
          id: "c",
          text: "The value a function returns",
          explanation: "No. That is a return value. A callback goes in as an argument.",
        },
        {
          id: "d",
          text: "A function that runs as soon as the file loads",
          explanation: "No. A callback runs only when the function that received it calls it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "callbacks-brackets",
      prompt:
        "`show` is a function. Which call hands `show` to `repeat` so that `repeat` can call it?",
      options: [
        {
          id: "a",
          text: "`repeat(3, show)`",
          explanation: "Right. The name without brackets is the function itself.",
        },
        {
          id: "b",
          text: "`repeat(3, show())`",
          explanation:
            "No. The brackets call show at once and pass its return value, usually undefined.",
        },
        {
          id: "c",
          text: '`repeat(3, "show")`',
          explanation: "No. That passes a string, and a string cannot be called.",
        },
        {
          id: "d",
          text: "`repeat(show(3))`",
          explanation: "No. That calls show with 3 and gives repeat only one argument.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "callbacks-higher-order",
      prompt: "Which of these is a higher-order function?",
      options: [
        {
          id: "a",
          text: "`function twice(fn) { return (x) => fn(fn(x)); }`",
          explanation: "Right. It takes a function and returns a new one.",
        },
        {
          id: "b",
          text: "`function double(n) { return n * 2; }`",
          explanation: "No. It takes a number and returns a number. No function goes in or out.",
        },
        {
          id: "c",
          text: '`function greet() { console.log("Hi"); }`',
          explanation: "No. It only prints. It neither takes nor returns a function.",
        },
        {
          id: "d",
          text: '`const word = "fn";`',
          explanation: "No. That is a string variable, not a function at all.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "callbacks-returned-function",
      prompt:
        "With `function chain(a, b) { return (v) => b(a(v)); }`, what does `const f = chain(...)` store in `f`?",
      options: [
        {
          id: "a",
          text: "A new function, which runs only when `f` is called",
          explanation: "Right. chain builds and returns an arrow function. Nothing else runs yet.",
        },
        {
          id: "b",
          text: "The result of running both callbacks",
          explanation:
            "No. The callbacks run later, inside the returned function, when f is called with a value.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. chain has a return statement, and it returns a function.",
        },
        {
          id: "d",
          text: "A copy of the callback `a`",
          explanation: "No. It is a new function that uses both a and b.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "callbacks-count-where",
      prompt:
        'With the `countWhere(text, test)` function from this lesson, what is `countWhere("level", (ch) => ch === "l")`?',
      options: [
        {
          id: "a",
          text: "`2`",
          explanation: "Right. The test is true for the first and the last letter.",
        },
        {
          id: "b",
          text: "`5`",
          explanation: "No. 5 is the length. countWhere only counts characters that pass the test.",
        },
        {
          id: "c",
          text: "`true`",
          explanation: "No. The test returns true or false, but countWhere returns a count.",
        },
        {
          id: "d",
          text: "`1`",
          explanation: "No. countWhere checks every character, not just the first match.",
        },
      ],
      correct: ["a"],
    },
  ],
});
