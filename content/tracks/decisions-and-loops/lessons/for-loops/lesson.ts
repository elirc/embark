import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "for-loops",
  track: "decisions-and-loops",
  title: "for loops",
  summary:
    "Write counting loops with for: start, test and update on one line. Count up, down and in steps, build a sum or a string in an accumulator, avoid off-by-one errors and colour a grid.",
  minutes: 25,
  access: "pro",
  concepts: ["loops", "for-loops", "counters", "accumulators", "off-by-one", "grids"],
  glossary: ["for-loop", "accumulator", "off-by-one-error"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-three-parts.mdx"),
      example: {
        files: {
          "main.js":
            'for (let i = 1; i <= 5; i++) {\n  console.log("up", i);\n}\nfor (let i = 3; i > 0; i--) {\n  console.log("down", i);\n}\nfor (let i = 0; i <= 20; i += 5) {\n  console.log("by fives", i);\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "times-table",
        type: "code",
        prompt:
          "Print the 7 times table with a for loop, from `7 x 1 = 7` to `7 x 10 = 70`, one line per number. Use the counter as the number you multiply by, and work out each result with `*`.",
        mode: "console",
        starter: { "main.js": "const number = 7;\n// Print the times table below.\n" },
        solution: {
          "main.js":
            "const number = 7;\n// Print the times table below.\nfor (let i = 1; i <= 10; i++) {\n  console.log(`${number} x ${i} = ${number * i}`);\n}\n",
        },
        wrongExample: {
          "main.js":
            "const number = 7;\nfor (let i = 1; i < 10; i++) {\n  console.log(`${number} x ${i} = ${number * i}`);\n}\n",
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            message: "Print the lines from inside a for loop.",
          },
          {
            type: "output",
            mode: "equals",
            expected:
              "7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35\n7 x 6 = 42\n7 x 7 = 49\n7 x 8 = 56\n7 x 9 = 63\n7 x 10 = 70",
            message:
              "The console should show ten lines, from 7 x 1 to 7 x 10, in the format from the task.",
          },
        ],
        hints: [
          "The counter should go from 1 to 10. Which test lets 10 in?",
          "A for loop's brackets hold the start, the test and the update. A template literal can put the counter and `number * i` into each line. See the section on the three parts and [for loop](/reference/for-loop).",
          "for (let i = _; i __ 10; i++) {\n  console.log(`${number} x ${i} = ${______ * i}`);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-accumulating.mdx"),
      example: {
        files: {
          "main.js":
            'let sum = 0;\nlet bar = "";\nfor (let i = 1; i <= 6; i++) {\n  sum += i;\n  bar += "#";\n}\nconsole.log(sum);\nconsole.log(bar);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "running-total",
        type: "predict",
        prompt:
          "Read the program and type every line it prints. Keep track of `i` and `total` as you go: write both down after each iteration. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  total += i;\n  console.log(i, total);\n}\nconsole.log("total", total);\n',
        },
        solution: {
          "main.js":
            'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  total += i;\n  console.log(i, total);\n}\nconsole.log("total", total);\n',
        },
        answer: "1 1\n2 3\n3 6\n4 10\ntotal 10",
        wrongAnswer: "1 1\n2 3\n3 6\ntotal 6",
        hints: [
          "Take one iteration at a time: add i to total, then print both.",
          "total is an accumulator: it keeps its value between iterations and grows by i each time. The test `i <= 4` includes 4. See the section on building up a result and [accumulator](/reference/accumulator).",
          "1 1\n2 _\n3 _\n4 __\ntotal __",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-down-by-fives",
        type: "blanks",
        prompt:
          "Fill in the blanks so the loop prints 20, 15, 10 and 5, one per line, and then `Time!`. It should stop before it reaches 0.",
        mode: "console",
        starter: {
          "main.js":
            'for (let t = {{start}}; t {{test}} 0; t {{update}}) {\n  console.log(t);\n}\nconsole.log("Time!");\n',
        },
        solution: {
          "main.js":
            'for (let t = 20; t > 0; t -= 5) {\n  console.log(t);\n}\nconsole.log("Time!");\n',
        },
        blanks: [
          { id: "start", answer: "20" },
          { id: "test", answer: ">" },
          { id: "update", answer: "-= 5", accept: ["-=5"] },
        ],
        wrongExample: {
          "main.js":
            'for (let t = 20; t >= 0; t -= 5) {\n  console.log(t);\n}\nconsole.log("Time!");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "20\n15\n10\n5\nTime!",
            message:
              "The console should count down from 20 in steps of 5, stop before 0, then show the last line.",
          },
        ],
        hints: [
          "Counting down means starting high and taking away in the update.",
          "To count down, start at the highest value, test with `>` and take away in the update with `-=`. A test with `>=` would let 0 through. See the section on the three parts and [for loop](/reference/for-loop).",
          "for (let t = __; t _ 0; t -= _) {",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-loops-on-the-grid.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 10);\nfor (let x = 0; x < 10; x++) {\n  setCell(x, 0, "teal");\n}\nfor (let x = 0; x < 10; x += 3) {\n  setCell(x, 2, "orange");\n}\nfor (let i = 4; i < 10; i++) {\n  setCell(i, i, "purple");\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "gold-stripe",
        type: "code",
        prompt:
          'The grid is 10 by 10. Use a for loop to colour every second cell of the top row `"gold"`: columns 0, 2, 4, 6 and 8 of row 0. Let the update count in steps of 2, instead of writing five `setCell` calls yourself.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 10);\n// Colour columns 0, 2, 4, 6 and 8 of row 0 gold.\n',
        },
        solution: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 10);\n// Colour columns 0, 2, 4, 6 and 8 of row 0 gold.\nfor (let x = 0; x < 10; x += 2) {\n  setCell(x, 0, "gold");\n}\n',
        },
        wrongExample: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 10);\nfor (let x = 0; x < 10; x++) {\n  setCell(x, 0, "gold");\n}\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            message: "Colour the cells from inside a for loop.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["#.#.#.#.#."], { "#": "gold" }],
            message:
              "Row 0 should have gold cells in columns 0, 2, 4, 6 and 8, with empty cells between them.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            countOf: "setCell",
            exactly: 5,
            message: "The loop should call setCell once for each of the five gold cells.",
          },
        ],
        hints: [
          "Which column does the loop start at, and how far should it jump each time?",
          'The update can move the counter by any step, such as `x += 2`. Use the counter as the column: `setCell(x, 0, "gold")`. See the section on loops on the grid and [for loop](/reference/for-loop).',
          'for (let x = 0; x < __; x += _) {\n  setCell(_, 0, "gold");\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sum-to-ten",
        type: "fix",
        prompt:
          "This program should add up the whole numbers from 1 to 10 and print `Sum: 55`. It prints `Sum: 45` instead. Find the off-by-one error and fix it.",
        mode: "console",
        starter: {
          "main.js":
            "let sum = 0;\nfor (let i = 1; i < 10; i++) {\n  sum += i;\n}\nconsole.log(`Sum: ${sum}`);\n",
        },
        solution: {
          "main.js":
            "let sum = 0;\nfor (let i = 1; i <= 10; i++) {\n  sum += i;\n}\nconsole.log(`Sum: ${sum}`);\n",
        },
        wrongExample: {
          "main.js":
            "let sum = 0;\nfor (let i = 0; i < 10; i++) {\n  sum += i;\n}\nconsole.log(`Sum: ${sum}`);\n",
        },
        checks: [
          {
            type: "value",
            name: "sum",
            expected: 55,
            message: "sum should hold the total of every whole number from 1 to 10, 10 included.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Sum: 55",
            message: "The console should show the label and the sum.",
          },
        ],
        hints: [
          "What is i in the last iteration? Is 10 ever added?",
          "`<` stops before the end value and `<=` includes it. Check the first and the last iteration. See the section on building up a result and [off-by-one error](/reference/off-by-one-error).",
          "for (let i = 1; i __ 10; i++) {",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "when-update-runs",
      prompt: "In `for (let i = 0; i < 3; i++)`, when does `i++` run?",
      options: [
        {
          id: "a",
          text: "After every iteration, just before the test is checked again",
          explanation:
            "Right. Start once, then test, block, update, test, block, update, until the test is false.",
        },
        {
          id: "b",
          text: "Before every iteration, ahead of the block",
          explanation:
            "No. If it ran first, the block would never see i at 0. The update runs after the block.",
        },
        {
          id: "c",
          text: "Once, when the loop starts",
          explanation: "No. That is the start part, `let i = 0`.",
        },
        {
          id: "d",
          text: "Only when the test is false",
          explanation: "No. When the test is false the loop ends; nothing in it runs again.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "count-the-iterations",
      prompt: "How many times does `for (let i = 0; i < 5; i++)` run its block?",
      options: [
        {
          id: "a",
          text: "5",
          explanation:
            "Right. i takes the values 0, 1, 2, 3 and 4. When it reaches 5 the test fails.",
        },
        {
          id: "b",
          text: "4",
          explanation: "No. Starting at 0 adds one iteration: count 0, 1, 2, 3, 4.",
        },
        {
          id: "c",
          text: "6",
          explanation: "No. `<` stops at 5 without running the block for it.",
        },
        {
          id: "d",
          text: "It never stops",
          explanation: "No. i++ moves i towards 5, so the test becomes false.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "count-by-threes",
      prompt: "Which loop gives i the values 3, 6, 9 and 12?",
      options: [
        {
          id: "a",
          text: "`for (let i = 3; i <= 12; i += 3)`",
          explanation: "Right. It starts at 3, moves by 3 and includes 12.",
        },
        {
          id: "b",
          text: "`for (let i = 3; i < 12; i += 3)`",
          explanation: "No. `<` stops before 12, so you get 3, 6 and 9: an off-by-one error.",
        },
        {
          id: "c",
          text: "`for (let i = 0; i <= 12; i += 3)`",
          explanation: "No. This starts at 0, so you get 0, 3, 6, 9 and 12.",
        },
        {
          id: "d",
          text: "`for (let i = 3; i <= 12; i++)`",
          explanation: "No. i++ moves by 1, so you get every number from 3 to 12.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "where-accumulator-goes",
      prompt: "A loop adds numbers into `total`. Where should `let total = 0;` go?",
      options: [
        {
          id: "a",
          text: "Before the loop",
          explanation:
            "Right. Declared before the loop, total keeps its value from one iteration to the next.",
        },
        {
          id: "b",
          text: "Inside the loop's block",
          explanation:
            "No. Then total starts again at 0 in every iteration and only ever holds the last number.",
        },
        {
          id: "c",
          text: "After the loop",
          explanation:
            "No. The loop uses total before that line runs, so the program stops with an error.",
        },
        {
          id: "d",
          text: "In the update part of the for brackets",
          explanation: "No. The update runs after every iteration; it is for moving the counter.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "counter-after-loop",
      prompt:
        "What happens when `for (let i = 0; i < 3; i++) {}` is followed by `console.log(i);`?",
      options: [
        {
          id: "a",
          text: "The program stops with a ReferenceError",
          explanation:
            "Right. A counter declared with let in the for brackets only exists inside the loop.",
        },
        {
          id: "b",
          text: "It prints 3",
          explanation:
            "No. i did reach 3 inside the loop, but it no longer exists after the closing bracket.",
        },
        {
          id: "c",
          text: "It prints 2",
          explanation: "No. The line after the loop cannot see i at all.",
        },
        {
          id: "d",
          text: "It prints undefined",
          explanation: "No. Reading a name that does not exist is an error, not undefined.",
        },
      ],
      correct: ["a"],
    },
  ],
});
