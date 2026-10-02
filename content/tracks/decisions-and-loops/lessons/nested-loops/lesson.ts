import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "nested-loops",
  track: "decisions-and-loops",
  title: "Nested loops",
  summary:
    "Put a loop inside a loop to work through rows and columns: build text row by row, fill and frame a grid, and keep each line at the right level.",
  minutes: 30,
  access: "pro",
  concepts: ["loops", "nested-loops", "grids", "accumulators"],
  glossary: ["nested-loop"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-loop-inside-a-loop.mdx"),
      example: {
        files: {
          "main.js":
            'for (let row = 1; row <= 3; row++) {\n  let line = "";\n  for (let col = 1; col <= 4; col++) {\n    line += "#";\n  }\n  console.log(line);\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pairs",
        type: "predict",
        prompt:
          "Read the program and type every line it prints, in order. Which counter changes faster, `a` or `b`? Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'for (let a = 1; a <= 2; a++) {\n  for (let b = 1; b <= 3; b++) {\n    console.log(a, b);\n  }\n}\nconsole.log("end");\n',
        },
        solution: {
          "main.js":
            'for (let a = 1; a <= 2; a++) {\n  for (let b = 1; b <= 3; b++) {\n    console.log(a, b);\n  }\n}\nconsole.log("end");\n',
        },
        answer: "1 1\n1 2\n1 3\n2 1\n2 2\n2 3\nend",
        wrongAnswer: "1 1\n2 1\n1 2\n2 2\n1 3\n2 3\nend",
        hints: [
          "Hold a at 1 and run the whole inner loop. Only then does a move on.",
          "The inner loop runs all of its iterations for each iteration of the outer loop, so b changes fastest. See the section on a loop inside a loop and [nested loop](/reference/nested-loop).",
          "1 1\n1 2\n1 _\n2 _\n2 _\n2 _\nend",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "staircase",
        type: "order",
        prompt:
          "Put the lines in order, with the right indentation, so the program prints a staircase of stars: `*`, `**`, `***` and `****` on four lines. Each row has as many stars as its number. Indent a line with Tab and outdent it with Shift+Tab. One line is not needed.",
        mode: "console",
        lines: [
          "for (let row = 1; row <= 4; row++) {",
          '  let line = "";',
          "  for (let i = 0; i < row; i++) {",
          '    line += "*";',
          "  }",
          "  console.log(line);",
          "}",
          "  for (let i = 0; i <= row; i++) {",
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6]],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 3, 5, 4, 6],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "*\n**\n***\n****",
            message: "The console should show four rows with 1, 2, 3 and 4 stars.",
          },
        ],
        hints: [
          "Start with the outer loop. What does each row need before its stars are added?",
          "Reset the row's text inside the outer loop, add one star per inner iteration, and print the row after the inner loop closes but before the outer one does. Each block is indented two more spaces than the line that opens it. See the section on a loop inside a loop and [nested loop](/reference/nested-loop).",
          'for (let row = 1; row <= 4; row++) {\n  let line = "";\n  for (...) {\n    ...\n  }\n  ...\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-rows-and-columns.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\nfor (let y = 0; y < 8; y++) {\n  for (let x = 0; x < 8; x++) {\n    if (y === 0) {\n      setCell(x, y, "crimson");\n    } else if ((x + y) % 2 === 0) {\n      setCell(x, y, "navy");\n    }\n  }\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fill-block",
        type: "code",
        prompt:
          'On the 8 by 8 grid, fill a block in the top-left corner that is 4 columns wide and 3 rows tall with `"teal"`. Use a nested loop: the outer loop for the rows `y`, the inner loop for the columns `x`.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\n// Fill the 4 by 3 block here.\n',
        },
        solution: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\n// Fill the 4 by 3 block here.\nfor (let y = 0; y < 3; y++) {\n  for (let x = 0; x < 4; x++) {\n    setCell(x, y, "teal");\n  }\n}\n',
        },
        wrongExample: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 8);\nfor (let y = 0; y < 3; y++) {\n  for (let x = 0; x <= 4; x++) {\n    setCell(x, y, "teal");\n  }\n}\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            message: "Colour the block from inside loops.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["####....", "####....", "####....", "........"], { "#": "teal" }],
            message:
              "The top-left block, 4 cells wide and 3 rows tall, should be teal, and the cells around it empty.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            countOf: "setCell",
            exactly: 12,
            message: "Each of the 12 cells in the block should be coloured exactly once.",
          },
        ],
        hints: [
          "How many rows does the block have, and how many columns? Those numbers go in the two tests.",
          "The outer loop counts rows with y and the inner loop counts columns with x. Both start at 0, and `<` stops just before the count. See the section on rows and columns and [nested loop](/reference/nested-loop).",
          'for (let y = 0; y < _; y++) {\n  for (let x = 0; x < _; x++) {\n    setCell(x, y, "teal");\n  }\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "frame",
        type: "code",
        prompt:
          'The grid is 6 columns wide and 5 rows tall. Draw a frame: colour every cell on the edge of the grid `"crimson"` and leave the inside empty. Visit every cell with a nested loop, and inside it use an `if` with `||` to decide whether the cell is on an edge: the left or right column, or the top or bottom row.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 5);\n// Draw the frame here.\n',
        },
        solution: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 5);\n// Draw the frame here.\nfor (let y = 0; y < 5; y++) {\n  for (let x = 0; x < 6; x++) {\n    if (x === 0 || x === 5 || y === 0 || y === 4) {\n      setCell(x, y, "crimson");\n    }\n  }\n}\n',
        },
        wrongExample: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 5);\nfor (let y = 0; y < 5; y++) {\n  for (let x = 0; x < 6; x++) {\n    if (x === 0 || x === 6 || y === 0 || y === 4) {\n      setCell(x, y, "crimson");\n    }\n  }\n}\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["######", "#....#", "#....#", "#....#", "######"], { "#": "crimson" }],
            message:
              "Every cell on the edge of the 6 by 5 grid should be crimson, and the cells inside should stay empty.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            countOf: "setCell",
            exactly: 18,
            message: "Each of the 18 edge cells should be coloured exactly once.",
          },
        ],
        hints: [
          "Which values of x and y put a cell on an edge? There are four of them.",
          "Columns go from 0 to 5 and rows from 0 to 4, so a cell is on an edge when x is 0 or 5, or y is 0 or 4. `||` is true when any one side is true. See the section on rows and columns and [nested loop](/reference/nested-loop).",
          'if (x === _ || x === _ || y === _ || y === _) {\n  setCell(x, y, "crimson");\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rows-keep-growing",
        type: "fix",
        prompt:
          "This program should print three rows of five `o` characters: `ooooo` on each of three lines. Instead, every row is longer than the one before. Find the bug and fix it.",
        mode: "console",
        starter: {
          "main.js":
            'let line = "";\nfor (let row = 1; row <= 3; row++) {\n  for (let col = 1; col <= 5; col++) {\n    line += "o";\n  }\n  console.log(line);\n}\n',
        },
        solution: {
          "main.js":
            'for (let row = 1; row <= 3; row++) {\n  let line = "";\n  for (let col = 1; col <= 5; col++) {\n    line += "o";\n  }\n  console.log(line);\n}\n',
        },
        wrongExample: {
          "main.js":
            'for (let row = 1; row <= 3; row++) {\n  for (let col = 1; col <= 5; col++) {\n    let line = "";\n    line += "o";\n  }\n  console.log(line);\n}\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "ooooo\nooooo\nooooo",
            message: "The console should show three rows, each exactly five characters long.",
          },
        ],
        hints: [
          "Look at where line gets its starting value. How many times does that line run?",
          "A row's accumulator must start empty at the beginning of every row: inside the outer loop, but outside the inner one. See the section on a loop inside a loop and [accumulator](/reference/accumulator).",
          'for (let row = 1; row <= 3; row++) {\n  let ____ = "";\n  for (let col = 1; col <= 5; col++) {',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "table-rows",
        type: "code",
        prompt:
          "Print a small multiplication table with a nested loop. Row `r` holds `r` times 1, 2, 3, 4 and 5, separated by spaces, so the console shows `1 2 3 4 5`, then `2 4 6 8 10`, then `3 6 9 12 15`. Build each row in an accumulator and print it once the row is complete. A space left at the end of a line does not matter.",
        mode: "console",
        starter: { "main.js": "// Print the three rows of the table.\n" },
        solution: {
          "main.js":
            '// Print the three rows of the table.\nfor (let r = 1; r <= 3; r++) {\n  let line = "";\n  for (let c = 1; c <= 5; c++) {\n    line += `${r * c} `;\n  }\n  console.log(line);\n}\n',
        },
        wrongExample: {
          "main.js":
            'for (let r = 1; r <= 3; r++) {\n  let line = "";\n  for (let c = 1; c <= 5; c++) {\n    line += `${r + c} `;\n  }\n  console.log(line);\n}\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            message: "Build the table with loops.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "1 2 3 4 5\n2 4 6 8 10\n3 6 9 12 15",
            message:
              "The console should show three rows of five products each, in the order from the task.",
          },
        ],
        hints: [
          "The outer loop picks the row number r; the inner loop picks the number c to multiply by.",
          "Reset the row's text inside the outer loop, add `r * c` and a space in the inner loop, and print after the inner loop ends. See the section on a loop inside a loop and [nested loop](/reference/nested-loop).",
          'for (let r = 1; r <= 3; r++) {\n  let line = "";\n  for (let c = 1; c <= _; c++) {\n    line += `${_ * _} `;\n  }\n  console.log(____);\n}',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "inner-runs-total",
      prompt:
        "How many times does the inner block run? `for (let a = 0; a < 3; a++) { for (let b = 0; b < 5; b++) { /* inner block */ } }`",
      options: [
        {
          id: "a",
          text: "15",
          explanation: "Right. The inner loop makes 5 iterations for each of the 3 outer ones.",
        },
        {
          id: "b",
          text: "8",
          explanation: "No. Nested loops multiply, they do not add: 3 times 5.",
        },
        {
          id: "c",
          text: "5",
          explanation: "No. The inner loop runs all 5 iterations again for every outer iteration.",
        },
        {
          id: "d",
          text: "3",
          explanation: "No. 3 is how often the outer block runs, not the inner one.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "faster-counter",
      prompt: "In a nested loop, which counter changes faster?",
      options: [
        {
          id: "a",
          text: "The inner loop's counter",
          explanation:
            "Right. It runs through all its values before the outer counter moves on once.",
        },
        {
          id: "b",
          text: "The outer loop's counter",
          explanation:
            "No. The outer counter changes only after the inner loop has finished completely.",
        },
        {
          id: "c",
          text: "Both change at the same speed",
          explanation: "No. Only the inner one changes in every inner iteration.",
        },
        {
          id: "d",
          text: "It depends on the names of the counters",
          explanation: "No. Names never change how a loop runs; only its position does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "print-level",
      prompt:
        "In the staircase program, why does `console.log(line)` sit after the inner loop's closing bracket but inside the outer loop?",
      options: [
        {
          id: "a",
          text: "So it prints each row once, after the row is complete",
          explanation:
            "Right. A line in the outer block runs once per row; the inner loop has finished building the row by then.",
        },
        {
          id: "b",
          text: "So it prints once for every star",
          explanation:
            "No. That would need it inside the inner loop, which prints half-built rows.",
        },
        {
          id: "c",
          text: "So it prints only once, at the very end",
          explanation: "No. For that it would have to come after the outer loop's closing bracket.",
        },
        {
          id: "d",
          text: "It does not matter where it goes",
          explanation:
            "No. The level a line sits at decides how many times it runs: once, once per row or once per star.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "grid-loop-tests",
      prompt:
        "After `size(6, 4)` (6 columns, 4 rows), which loops visit every cell with `setCell(x, y, color)`?",
      options: [
        {
          id: "a",
          text: "Outer `for (let y = 0; y < 4; y++)`, inner `for (let x = 0; x < 6; x++)`",
          explanation: "Right. y counts the 4 rows and x counts the 6 columns, both from 0.",
        },
        {
          id: "b",
          text: "Outer `for (let y = 0; y < 6; y++)`, inner `for (let x = 0; x < 4; x++)`",
          explanation:
            "No. The counts are swapped: y reaches row 4, which does not exist, and setCell stops with an error.",
        },
        {
          id: "c",
          text: "Outer `for (let y = 0; y < 4; y++)`, inner `for (let x = 0; x < 4; x++)`",
          explanation: "No. x never reaches columns 4 and 5, so the right side is missed.",
        },
        {
          id: "d",
          text: "Outer `for (let y = 0; y <= 4; y++)`, inner `for (let x = 0; x <= 6; x++)`",
          explanation:
            "No. `<=` goes one past the last row and column: an off-by-one error that stops with an error.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "where-to-reset",
      prompt: 'Each printed row should start empty. Where does `let line = "";` go?',
      options: [
        {
          id: "a",
          text: "Inside the outer loop, before the inner loop",
          explanation: "Right. It runs once at the start of every row, so each row starts empty.",
        },
        {
          id: "b",
          text: "Before both loops",
          explanation:
            "No. Then it is set only once, and every row adds to the text of the rows before it.",
        },
        {
          id: "c",
          text: "Inside the inner loop",
          explanation:
            "No. It would be reset before every single character, and the outer block could not even see it.",
        },
        {
          id: "d",
          text: "After both loops",
          explanation:
            "No. The loops need line before that point, so the program stops with an error.",
        },
      ],
      correct: ["a"],
    },
  ],
});
