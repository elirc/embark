import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const power = (stop: string, smaller: string) =>
  js(
    "function power(base, exponent) {",
    `  if (exponent === ${stop}) {`,
    "    return 1;",
    "  }",
    `  return base * power(base, ${smaller});`,
    "}",
    "console.log(power(2, 5));",
    "console.log(power(3, 3));",
  );

const CLIMB = js(
  "function climb(n) {",
  "  if (n === 0) {",
  '    console.log("top");',
  "    return;",
  "  }",
  "  console.log(`up ${n}`);",
  "  climb(n - 1);",
  "  console.log(`down ${n}`);",
  "}",
  "climb(2);",
);

const SPIRAL_HEAD = ['import { move, turn, color } from "hoist/pen";', ""];
const SPIRAL_TAIL = ["", 'color("purple");', "spiral(100);"];

export default defineLesson({
  slug: "recursion",
  track: "functions",
  title: "Recursion",
  summary:
    "Solve a problem with a function that calls itself: a base case, a recursive case, the call stack that keeps track, and the stack overflow when the calls never stop.",
  minutes: 30,
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "call-stack", "stack-overflow", "pen"],
  glossary: [
    "recursion",
    "base-case",
    "recursive-case",
    "call-stack",
    "stack-overflow",
    "range-error",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-a-function-that-calls-itself.mdx"),
      example: {
        files: {
          "main.js": js(
            "function countdown(n) {",
            "  if (n === 0) {",
            '    console.log("Lift off!");',
            "    return;",
            "  }",
            "  console.log(n);",
            "  countdown(n - 1);",
            "}",
            "countdown(3);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sum-digits",
        type: "code",
        prompt:
          "Write a recursive function `sumDigits(n)` that adds up the digits of a whole number, so `sumDigits(4096)` is `4 + 0 + 9 + 6`, which is `19`. Base case: a number below 10 is a single digit, so return it. Recursive case: add the last digit, `n % 10`, to the digit sum of the rest, `Math.floor(n / 10)`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function sumDigits(n) {",
            "  // your code here",
            "}",
            "",
            "console.log(sumDigits(4096));",
          ),
        },
        solution: {
          "main.js": js(
            "function sumDigits(n) {",
            "  if (n < 10) {",
            "    return n;",
            "  }",
            "  return (n % 10) + sumDigits(Math.floor(n / 10));",
            "}",
            "",
            "console.log(sumDigits(4096));",
          ),
        },
        wrongExample: {
          "main.js": js(
            "function sumDigits(n) {",
            "  if (n < 10) {",
            "    return n;",
            "  }",
            "  return (n % 10) + sumDigits(n / 10);",
            "}",
            "",
            "console.log(sumDigits(4096));",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "sumDigits",
            args: [7],
            expected: 7,
            message: "A single digit should be its own digit sum.",
          },
          {
            type: "call",
            fn: "sumDigits",
            args: [4096],
            expected: 19,
            message: "sumDigits(4096) should add the four digits together.",
          },
          {
            type: "call",
            fn: "sumDigits",
            args: [1000],
            expected: 1,
            message: "Zeros add nothing, so a one followed by zeros should sum to 1.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "sumDigits" },
            message:
              "Solve it with recursion: sumDigits should call itself for the rest of the digits.",
          },
        ],
        hints: [
          "Start with the base case: when is the answer obvious? Then write one line that splits off the last digit.",
          "`n % 10` is the last digit, and `Math.floor(n / 10)` is the number without it. Rounding down matters: without it the number never becomes a whole smaller number. See the section on a function that calls itself and [base case](/reference/base-case).",
          "if (n < 10) {\n  return _;\n}\nreturn (n % 10) + _________(Math.floor(n / 10));",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-the-call-stack.mdx"),
      example: {
        files: {
          "main.js": js(
            "function factorial(n) {",
            "  if (n === 1) {",
            "    return 1;",
            "  }",
            "  return n * factorial(n - 1);",
            "}",
            "console.log(factorial(4));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "climb-predict",
        type: "predict",
        prompt:
          "This function prints one line before its recursive call and one line after it. Read it and type the five lines it prints, in order. Think about the call stack: the lines after the call run as the stack unwinds. Then run it to check.",
        mode: "console",
        starter: { "main.js": CLIMB },
        solution: { "main.js": CLIMB },
        answer: "up 2\nup 1\ntop\ndown 1\ndown 2",
        wrongAnswer: "up 2\nup 1\ntop\ndown 2\ndown 1",
        hints: [
          "Follow the calls down first: `climb(2)`, then `climb(1)`, then `climb(0)`.",
          "A call that is waiting for another call to finish has not printed its `down` line yet. The last call to start is the first to finish. See the section on the call stack and [call stack](/reference/call-stack).",
          "up 2\nup 1\ntop\ndown _\ndown _",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sum-to-overflow",
        type: "fix",
        prompt:
          "`sumTo(n)` should add up all the whole numbers from `n` down to 1, so `sumTo(4)` is `4 + 3 + 2 + 1`, which is `10`. Running it stops with `RangeError: Maximum call stack size exceeded`. Read the explanation under the error, then fix the function so it keeps its recursion but stops.",
        mode: "console",
        starter: {
          "main.js": js(
            "function sumTo(n) {",
            "  return n + sumTo(n - 1);",
            "}",
            "",
            "console.log(sumTo(4));",
          ),
        },
        solution: {
          "main.js": js(
            "function sumTo(n) {",
            "  if (n === 1) {",
            "    return 1;",
            "  }",
            "  return n + sumTo(n - 1);",
            "}",
            "",
            "console.log(sumTo(4));",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "sumTo",
            args: [1],
            expected: 1,
            message: "sumTo(1) should stop straight away with the answer 1.",
          },
          {
            type: "call",
            fn: "sumTo",
            args: [4],
            expected: 10,
            message: "sumTo(4) should add 4, 3, 2 and 1.",
          },
          {
            type: "call",
            fn: "sumTo",
            args: [10],
            expected: 55,
            message: "sumTo should work for bigger numbers too.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "sumTo" },
            message: "Keep the recursion: sumTo should still call itself.",
          },
        ],
        hints: [
          "The function always calls itself. Is there any input for which it answers without another call?",
          "Add a base case before the recursive call: for the smallest input, return its answer straight away. See the section on the call stack and [stack overflow](/reference/stack-overflow).",
          "if (n === _) {\n  return _;\n}\nreturn n + sumTo(n - 1);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "power-blanks",
        type: "blanks",
        prompt:
          "`power(base, exponent)` multiplies `base` by itself `exponent` times, so `power(2, 5)` is `32`. Any number to the power 0 is 1. Fill in the base case and the recursive call so the program prints `32` and `27`.",
        mode: "console",
        starter: { "main.js": power("{{stop}}", "{{smaller}}") },
        solution: { "main.js": power("0", "exponent - 1") },
        blanks: [
          { id: "stop", answer: "0" },
          { id: "smaller", answer: "exponent - 1" },
        ],
        wrongExample: { "main.js": power("1", "exponent - 1") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "32\n27",
            message: "The console should show 2 to the power 5 and 3 to the power 3.",
          },
          {
            type: "call",
            fn: "power",
            args: [5, 0],
            expected: 1,
            message: "Any number to the power 0 should be 1.",
          },
          {
            type: "call",
            fn: "power",
            args: [10, 3],
            expected: 1000,
            message: "power(10, 3) should multiply three tens together.",
          },
        ],
        hints: [
          "Which exponent has an answer you know without multiplying anything?",
          "The base case is the smallest exponent, whose answer is 1. Each recursive call should use an exponent one smaller, so it heads towards the base case. See the section on a function that calls itself and [recursive case](/reference/recursive-case).",
          "if (exponent === _) {\n  return 1;\n}\nreturn base * power(base, ________ - 1);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/07-drawing-with-recursion.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { move, turn, color, width, penUp, penDown, goto } from "hoist/pen";',
            "",
            "function branch(length) {",
            "  if (length < 12) {",
            "    return;",
            "  }",
            "  move(length);",
            "  turn(-25);",
            "  branch(length * 0.7);",
            "  turn(50);",
            "  branch(length * 0.7);",
            "  turn(-25);",
            "  move(-length);",
            "}",
            "",
            "penUp();",
            "goto(0, -170);",
            "penDown();",
            'color("sienna");',
            "width(3);",
            "branch(70);",
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "recursive-spiral",
        type: "code",
        prompt:
          "Write a recursive function `spiral(length)` that draws a square spiral. Base case: if `length` is less than 10, return without drawing. Recursive case: move `length`, turn `90`, then call `spiral` with a length 10 shorter. The call `spiral(100)` at the bottom should then draw ten sides, from 100 down to 10.",
        mode: "canvas",
        starter: {
          "main.js": js(...SPIRAL_HEAD, "// Write spiral(length) here.", "", ...SPIRAL_TAIL),
        },
        solution: {
          "main.js": js(
            ...SPIRAL_HEAD,
            "// Write spiral(length) here.",
            "function spiral(length) {",
            "  if (length < 10) {",
            "    return;",
            "  }",
            "  move(length);",
            "  turn(90);",
            "  spiral(length - 10);",
            "}",
            ...SPIRAL_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SPIRAL_HEAD,
            "function spiral(length) {",
            "  for (let side = length; side >= 10; side = side - 10) {",
            "    move(side);",
            "    turn(90);",
            "  }",
            "}",
            ...SPIRAL_TAIL,
          ),
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 10,
            message: "spiral(100) should draw ten sides, from 100 down to 10.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "move", args: [100] },
              { fn: "turn", args: [90] },
              { fn: "move", args: [90] },
              { fn: "turn", args: [90] },
              { fn: "move", args: [80] },
            ],
            message:
              "Each side should be 10 shorter than the one before, with a turn of 90 after each.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "spiral" },
            message:
              "Draw the spiral with recursion: spiral should call itself instead of using a loop.",
          },
        ],
        hints: [
          "One call draws one side. Who draws the rest of the spiral?",
          "After the move and the turn, call `spiral` again with `length - 10`. The `if` at the top stops the calls when the side gets too short. See the section on drawing with recursion and [recursion](/reference/recursion).",
          "function spiral(length) {\n  if (length < __) {\n    return;\n  }\n  move(______);\n  turn(__);\n  ______(length - 10);\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "recursion-base-case",
      prompt: "What is the base case of a recursive function?",
      options: [
        {
          id: "a",
          text: "The input it can answer straight away, without calling itself again",
          explanation: "Right. It is where the chain of calls stops.",
        },
        {
          id: "b",
          text: "The first call, made from outside the function",
          explanation: "No. The first call can be any input. The base case is about when to stop.",
        },
        {
          id: "c",
          text: "The line where the function calls itself",
          explanation: "No. That is the recursive case.",
        },
        {
          id: "d",
          text: "The biggest input the function can handle",
          explanation: "No. The base case is usually the smallest input.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "recursion-overflow-cause",
      prompt:
        "A program stops with `RangeError: Maximum call stack size exceeded`. What is the most likely cause?",
      options: [
        {
          id: "a",
          text: "A function keeps calling itself and never reaches its base case",
          explanation: "Right. Each call adds a frame until the stack is full.",
        },
        {
          id: "b",
          text: "A number became too big",
          explanation: "No. Big numbers become Infinity; they do not fill the call stack.",
        },
        {
          id: "c",
          text: "A loop ran too many times",
          explanation:
            "No. A loop does not add frames to the call stack. Hoist stops long loops with a different message.",
        },
        {
          id: "d",
          text: "A variable was declared twice",
          explanation: "No. That is a SyntaxError, reported before anything runs.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "recursion-stack-order",
      prompt:
        "`factorial(3)` calls `factorial(2)`, which calls `factorial(1)`. Which call finishes first?",
      options: [
        {
          id: "a",
          text: "`factorial(1)`",
          explanation: "Right. The last call to start is on top of the stack, so it returns first.",
        },
        {
          id: "b",
          text: "`factorial(3)`",
          explanation: "No. factorial(3) is waiting for factorial(2), so it finishes last.",
        },
        {
          id: "c",
          text: "`factorial(2)`",
          explanation: "No. factorial(2) is waiting for factorial(1) to return its answer.",
        },
        {
          id: "d",
          text: "They all finish at the same time",
          explanation: "No. JavaScript runs one call at a time; the stack unwinds from the top.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "recursion-towards-base",
      prompt:
        "`function down(n) { if (n === 0) { return; } down(n + 1); }` What happens when you call `down(3)`?",
      options: [
        {
          id: "a",
          text: "It stops with a stack overflow, because n moves away from 0",
          explanation: "Right. The base case exists but is never reached.",
        },
        {
          id: "b",
          text: "It returns after three calls",
          explanation: "No. n goes 3, 4, 5 and so on. It never gets to 0.",
        },
        {
          id: "c",
          text: "It returns at once, because there is a base case",
          explanation: "No. Having a base case is not enough: each call must move towards it.",
        },
        {
          id: "d",
          text: "It runs forever without an error",
          explanation: "No. Every call adds a frame, and the stack runs out of room.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "recursion-after-call",
      prompt: "In a recursive function, when does a line written after the recursive call run?",
      options: [
        {
          id: "a",
          text: "After the inner call has returned, as the stack unwinds",
          explanation: "Right. That is why the climb example prints its down lines in reverse.",
        },
        {
          id: "b",
          text: "Never, because the function has already called itself",
          explanation:
            "No. The call pauses the function; it carries on when the inner call returns.",
        },
        {
          id: "c",
          text: "Before the recursive call",
          explanation: "No. Lines run in order. The call has to finish first.",
        },
        {
          id: "d",
          text: "Only in the base case",
          explanation:
            "No. The base case returns before reaching it. Every other call runs it on the way back.",
        },
      ],
      correct: ["a"],
    },
  ],
});
