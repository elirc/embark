import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "tracing-loops",
  track: "decisions-and-loops",
  title: "Tracing loops by hand",
  summary:
    "Run a loop in your head with a trace table, predict exactly what it prints, and use the table to find off-by-one errors and write loops from a trace.",
  minutes: 30,
  access: "pro",
  concepts: ["loops", "tracing", "trace-tables", "off-by-one", "debugging"],
  glossary: ["tracing", "trace-table"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-trace-tables.mdx"),
      example: {
        files: {
          "main.js":
            "let total = 0;\nlet n = 1;\nwhile (n < 10) {\n  total += n;\n  n += 3;\n}\nconsole.log(total, n);\n",
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "reverse-trace",
        type: "predict",
        prompt:
          "Trace this loop with a table that has columns for `i`, `word[i]` and `result`. Then type every line the program prints, and run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const word = "stop";\nlet result = "";\nfor (let i = word.length - 1; i >= 0; i--) {\n  result += word[i];\n  console.log(result);\n}\n',
        },
        solution: {
          "main.js":
            'const word = "stop";\nlet result = "";\nfor (let i = word.length - 1; i >= 0; i--) {\n  result += word[i];\n  console.log(result);\n}\n',
        },
        answer: "p\npo\npot\npots",
        wrongAnswer: "s\nst\nsto\nstop",
        hints: [
          "What is `word.length - 1` for a four-letter word? That is where i starts.",
          "The counter goes down from the last index to 0, and each iteration adds the character at index i to the end of result. See the section on trace tables and [trace table](/reference/trace-table).",
          "p\np_\np__\n____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "print-the-trace",
        type: "code",
        prompt:
          "Make the program print its own trace table. Add one `console.log` inside the loop, after `total` changes, that prints a line like `i: 1, total: 1` in every iteration. Together with the last line, the console should show `i: 1, total: 1`, `i: 2, total: 5`, `i: 3, total: 14`, `i: 4, total: 30` and then `Final: 30`.",
        mode: "console",
        starter: {
          "main.js":
            'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  total += i * i;\n  // Print i and total here.\n}\nconsole.log("Final:", total);\n',
        },
        solution: {
          "main.js":
            'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  total += i * i;\n  // Print i and total here.\n  console.log(`i: ${i}, total: ${total}`);\n}\nconsole.log("Final:", total);\n',
        },
        wrongExample: {
          "main.js":
            'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  console.log(`i: ${i}, total: ${total}`);\n  total += i * i;\n}\nconsole.log("Final:", total);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "i: 1, total: 1\ni: 2, total: 5\ni: 3, total: 14\ni: 4, total: 30\nFinal: 30",
            message:
              "The console should show one line per iteration with i and the new total, then the final line.",
          },
        ],
        hints: [
          "One console.log inside the loop is enough. Where must it go to see the new total?",
          "Lines run in order, so a `console.log` after `total += i * i` prints the updated total. A template literal builds the `i: 1, total: 1` text. See the section on trace tables and [tracing](/reference/tracing).",
          "  total += i * i;\n  console.log(`i: ${_}, total: ${_____}`);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "swap-steps",
        type: "predict",
        prompt:
          "Three variables change together in this loop. Trace it with a table that has columns for `i`, `next`, `a` and `b`, then type what the program prints. The `const next` inside the block is created afresh on every iteration, so declaring it there is fine. Run it to check.",
        mode: "console",
        starter: {
          "main.js":
            "let a = 1;\nlet b = 1;\nfor (let i = 0; i < 4; i++) {\n  const next = a + b;\n  a = b;\n  b = next;\n}\nconsole.log(a, b);\n",
        },
        solution: {
          "main.js":
            "let a = 1;\nlet b = 1;\nfor (let i = 0; i < 4; i++) {\n  const next = a + b;\n  a = b;\n  b = next;\n}\nconsole.log(a, b);\n",
        },
        answer: "5 8",
        wrongAnswer: "3 5",
        hints: [
          "Fill in one row per iteration. How many iterations are there?",
          "i takes the values 0, 1, 2 and 3: four iterations. In each one, next is worked out from the old a and b before either of them changes. See the section on trace tables and [trace table](/reference/trace-table).",
          "After each iteration, a and b are: 1 2, then 2 3, then 3 _, then _ _.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "match-the-table",
        type: "blanks",
        prompt:
          "Here is the trace of a loop that prints its counter:\n\n| iteration | `i` |\n| --- | --- |\n| 1 | 2 |\n| 2 | 5 |\n| 3 | 8 |\n| 4 | 11 |\n\nAfter the fourth iteration the test is false and the loop ends. Fill in the start, the test operator and the update so the program prints 2, 5, 8 and 11, one per line.",
        mode: "console",
        starter: {
          "main.js":
            "for (let i = {{start}}; i {{test}} 12; i {{update}}) {\n  console.log(i);\n}\n",
        },
        solution: {
          "main.js": "for (let i = 2; i < 12; i += 3) {\n  console.log(i);\n}\n",
        },
        blanks: [
          { id: "start", answer: "2" },
          { id: "test", answer: "<", accept: ["<="] },
          { id: "update", answer: "+= 3", accept: ["+=3"] },
        ],
        wrongExample: {
          "main.js": "for (let i = 2; i < 12; i++) {\n  console.log(i);\n}\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "2\n5\n8\n11",
            message: "The console should show the four values from the trace table, one per line.",
          },
        ],
        hints: [
          "Read the table: the first value is the start, and the gap between two rows is the step.",
          "The update moves i by the gap between rows, here 3. The test must be true for 11 and false for the next value, 14. See the section on trace tables and [for loop](/reference/for-loop).",
          "for (let i = _; i _ 12; i += _) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "halve-or-triple",
        type: "predict",
        prompt:
          "Trace the loop with a table that has columns for `x` and `steps`, row by row, until the test is false. Then choose what the program prints.",
        mode: "console",
        starter: {
          "main.js":
            "let x = 6;\nlet steps = 0;\nwhile (x !== 1) {\n  if (x % 2 === 0) {\n    x = x / 2;\n  } else {\n    x = x * 3 + 1;\n  }\n  steps++;\n}\nconsole.log(steps);\n",
        },
        solution: {
          "main.js":
            "let x = 6;\nlet steps = 0;\nwhile (x !== 1) {\n  if (x % 2 === 0) {\n    x = x / 2;\n  } else {\n    x = x * 3 + 1;\n  }\n  steps++;\n}\nconsole.log(steps);\n",
        },
        answer: "8",
        answerMode: "choose",
        options: ["6", "7", "8", "9"],
        wrongAnswer: "7",
        hints: [
          "Write a new row each time x changes. Is x even or odd in that row?",
          "`x % 2 === 0` is true for even numbers, which are halved; odd numbers become 3 times x plus 1. steps grows by 1 in every iteration, and the loop ends once x is 1. See the section on trace tables and [remainder](/reference/remainder).",
          "x goes 6, 3, 10, 5, 16, _, _, _, 1. Count the changes.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-multiples",
        type: "fix",
        prompt:
          "This program should count the multiples of 3 between 1 and 20 (3, 6, 9, 12, 15 and 18) and print `Multiples of 3: 6`. It prints `Multiples of 3: 7`. Trace the first and the last iterations to find the problem, then fix the loop.",
        mode: "console",
        starter: {
          "main.js":
            "let count = 0;\nfor (let i = 0; i < 20; i++) {\n  if (i % 3 === 0) {\n    count++;\n  }\n}\nconsole.log(`Multiples of 3: ${count}`);\n",
        },
        solution: {
          "main.js":
            "let count = 0;\nfor (let i = 1; i <= 20; i++) {\n  if (i % 3 === 0) {\n    count++;\n  }\n}\nconsole.log(`Multiples of 3: ${count}`);\n",
        },
        wrongExample: {
          "main.js":
            "let count = 0;\nfor (let i = 0; i <= 20; i++) {\n  if (i % 3 === 0) {\n    count++;\n  }\n}\nconsole.log(`Multiples of 3: ${count}`);\n",
        },
        checks: [
          {
            type: "value",
            name: "count",
            expected: 6,
            message: "count should hold how many of the numbers from 1 to 20 divide exactly by 3.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Multiples of 3: 6",
            message: "The console should show the label and the count.",
          },
        ],
        hints: [
          "What is i in the first iteration? Is that number between 1 and 20?",
          "`0 % 3` is 0, so the first iteration counts 0 as a multiple of 3. The loop should cover exactly the numbers 1 to 20. See the section on trace tables and [off-by-one error](/reference/off-by-one-error).",
          "for (let i = _; i __ 20; i++) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "score-rounds",
        type: "code",
        prompt:
          "Write the loop that produces this trace. A score starts at 1. In every round the score is tripled and then 1 is taken away, and the program prints a line for that round. The rounds go on while the score is 100 or less:\n\n| round | score |\n| --- | --- |\n| 1 | 2 |\n| 2 | 5 |\n| 3 | 14 |\n| 4 | 41 |\n| 5 | 122 |\n\nThe console should show `Round 1: 2`, `Round 2: 5` and so on, up to `Round 5: 122`. Use a while loop, because the number of rounds is not known in advance.",
        mode: "console",
        starter: { "main.js": "let score = 1;\nlet round = 0;\n// Play the rounds here.\n" },
        solution: {
          "main.js":
            "let score = 1;\nlet round = 0;\n// Play the rounds here.\nwhile (score <= 100) {\n  score = score * 3 - 1;\n  round++;\n  console.log(`Round ${round}: ${score}`);\n}\n",
        },
        wrongExample: {
          "main.js":
            "let score = 1;\nlet round = 0;\nwhile (score <= 100) {\n  console.log(`Round ${round}: ${score}`);\n  score = score * 3 - 1;\n  round++;\n}\n",
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "while" },
            message: "Play the rounds with a while loop.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Round 1: 2\nRound 2: 5\nRound 3: 14\nRound 4: 41\nRound 5: 122",
            message:
              "The console should show one line per round, with the round number and the new score, as in the table.",
          },
        ],
        hints: [
          "Each iteration does three things: change the score, count the round, print the line. In which order?",
          "The test keeps the loop going while the score is 100 or less. Change score and round before printing, so the line shows the new values. See the section on trace tables and [while loop](/reference/while-loop).",
          "while (score __ 100) {\n  score = score * _ - _;\n  round++;\n  console.log(`Round ${_____}: ${_____}`);\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "trace-table-shape",
      prompt: "What does a trace table for a loop usually have?",
      options: [
        {
          id: "a",
          text: "A column for each variable (and the test), and a row for each iteration",
          explanation:
            "Right. Each row shows the values at the end of one iteration, so you can see how they change.",
        },
        {
          id: "b",
          text: "A row for each line of the program, with no values",
          explanation:
            "No. The point of the table is the values: what each variable holds after each iteration.",
        },
        {
          id: "c",
          text: "Only what the program prints",
          explanation:
            "No. The output alone hides the variables, and they are what explain the output.",
        },
        {
          id: "d",
          text: "Only the final value of each variable",
          explanation:
            "No. The final values come last; the rows before them show how they got there.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "counter-after-while",
      prompt: "After `let i = 0; while (i < 3) { i++; }`, what does i hold?",
      options: [
        {
          id: "a",
          text: "`3`",
          explanation:
            "Right. The loop ends on the first test that fails, and `3 < 3` is the first false one.",
        },
        {
          id: "b",
          text: "`2`",
          explanation:
            "No. 2 was the value in the last iteration's test, but that iteration then added 1.",
        },
        {
          id: "c",
          text: "`4`",
          explanation: "No. When i is 3 the test fails, so no more increments run.",
        },
        {
          id: "d",
          text: "`0`",
          explanation: "No. i++ inside the block changes i in every iteration.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "print-before-change",
      prompt: "What does this print? `let n = 1; while (n <= 3) { console.log(n); n *= 2; }`",
      options: [
        {
          id: "a",
          text: "1 and 2",
          explanation:
            "Right. It prints n, then doubles it: 1 is printed, then 2. When n is 4 the test fails.",
        },
        {
          id: "b",
          text: "2 and 4",
          explanation:
            "No. console.log comes before the doubling, so each line shows the value before it changes.",
        },
        {
          id: "c",
          text: "1, 2 and 4",
          explanation: "No. When n is 4, `4 <= 3` is false, so the block does not run again.",
        },
        {
          id: "d",
          text: "1, 2 and 3",
          explanation: "No. n is doubled, not increased by 1, so it is never 3.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "where-off-by-one-hides",
      prompt: "When you trace a loop, where do off-by-one errors usually show up?",
      options: [
        {
          id: "a",
          text: "In the first or the last iteration",
          explanation:
            "Right. A wrong start value or a `<` that should be `<=` changes only the edges of the loop.",
        },
        {
          id: "b",
          text: "In the middle iterations",
          explanation:
            "No. The middle usually looks fine; the extra or missing iteration is at an end.",
        },
        {
          id: "c",
          text: "Only in while loops",
          explanation: "No. for loops get them just as often, from the start value or the test.",
        },
        {
          id: "d",
          text: "Only in nested loops",
          explanation: "No. Any loop with a counter can run one time too many or too few.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "program-traces-itself",
      prompt: "What is a quick way to make a program print its own trace?",
      options: [
        {
          id: "a",
          text: "Add a `console.log` of every variable inside the loop",
          explanation:
            "Right. Each iteration prints one row of your trace table. Remove the line when you are done.",
        },
        {
          id: "b",
          text: "Add `break` at the start of the loop",
          explanation: "No. That stops the loop before its first iteration does anything.",
        },
        {
          id: "c",
          text: "Add a `console.log` after the loop",
          explanation: "No. That shows only the final values, not how they changed.",
        },
        {
          id: "d",
          text: "Declare every variable with `const`",
          explanation:
            "No. A loop's counter and accumulators change, so const would stop the program with a TypeError.",
        },
      ],
      correct: ["a"],
    },
  ],
});
