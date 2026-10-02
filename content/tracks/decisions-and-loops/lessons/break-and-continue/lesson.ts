import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "break-and-continue",
  track: "decisions-and-loops",
  title: "break and continue",
  summary:
    "Leave a loop early with break, skip one iteration with continue, and avoid the while-loop trap where continue skips the counter update.",
  minutes: 25,
  access: "pro",
  concepts: ["loops", "break", "continue", "grids"],
  glossary: ["break", "continue"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-break.mdx"),
      example: {
        files: {
          "main.js":
            'for (let n = 50; n <= 100; n++) {\n  if (n % 7 === 0) {\n    console.log("First multiple of 7:", n);\n    break;\n  }\n}\nconsole.log("Search over");\n\nlet roll = 1;\nwhile (true) {\n  roll = roll * 2 + 1;\n  if (roll > 40) {\n    break;\n  }\n}\nconsole.log(roll);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-big-square",
        type: "code",
        prompt:
          "Find the smallest whole number whose square is greater than `limit`. Loop `n` upward from 1. In the first iteration where `n * n` is greater than `limit`, print one line in the form `5 x 5 = 25` (with the real numbers) and stop the loop with `break`. The console should show only that one line.",
        mode: "console",
        starter: {
          "main.js":
            "const limit = 500;\n// Find the first n whose square is greater than limit.\n",
        },
        solution: {
          "main.js":
            "const limit = 500;\n// Find the first n whose square is greater than limit.\nfor (let n = 1; n <= limit; n++) {\n  if (n * n > limit) {\n    console.log(`${n} x ${n} = ${n * n}`);\n    break;\n  }\n}\n",
        },
        wrongExample: {
          "main.js":
            "const limit = 500;\nfor (let n = 1; n <= limit; n++) {\n  if (n * n > limit) {\n    console.log(`${n} x ${n} = ${n * n}`);\n  }\n}\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "23 x 23 = 529",
            message:
              "The console should show exactly one line: the first number whose square is greater than limit, in the format from the task.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "break" },
            message: "Stop the loop with break as soon as you have found the number.",
          },
        ],
        hints: [
          "Check each n in turn. What should happen the first time `n * n > limit` is true?",
          "Inside the loop, an `if` tests the square. Print the line, then `break`, so no later numbers are printed. See the section on leaving a loop early and [break](/reference/break).",
          "if (n * n > limit) {\n  console.log(`${n} x ${n} = ${n * n}`);\n  _____;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-continue.mdx"),
      example: {
        files: {
          "main.js":
            'for (let i = 1; i <= 10; i++) {\n  if (i % 3 === 0) {\n    continue;\n  }\n  console.log("for", i);\n}\n\nlet i = 0;\nwhile (i < 10) {\n  i++;\n  if (i % 3 === 0) {\n    continue;\n  }\n  console.log("while", i);\n}\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "skip-and-stop",
        type: "predict",
        prompt:
          "Read the program and type every line it prints. For each value of `i`, decide: is it skipped, does the loop stop, or is it printed? Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'for (let i = 1; i <= 6; i++) {\n  if (i === 2) {\n    continue;\n  }\n  if (i === 5) {\n    break;\n  }\n  console.log(i);\n}\nconsole.log("done");\n',
        },
        solution: {
          "main.js":
            'for (let i = 1; i <= 6; i++) {\n  if (i === 2) {\n    continue;\n  }\n  if (i === 5) {\n    break;\n  }\n  console.log(i);\n}\nconsole.log("done");\n',
        },
        answer: "1\n3\n4\ndone",
        wrongAnswer: "1\n3\n4\n6\ndone",
        hints: [
          "Go through i = 1, 2, 3 and so on, and for each value check the two ifs in order.",
          "`continue` skips the rest of that one iteration; `break` ends the loop, so no later numbers are printed. The line after the loop still runs. See the section on skipping an iteration and [continue](/reference/continue).",
          "1\n_\n_\ndone",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "break-continue-facts",
        type: "choice",
        prompt:
          "Choose every statement that is true. More than one is right, so think about each one on its own.",
        question: {
          id: "break-continue-facts",
          prompt: "Which of these statements about `break` and `continue` are true?",
          multi: true,
          options: [
            {
              id: "a",
              text: "`break` ends the whole loop, and the line after the loop runs next.",
              explanation: "True. No more iterations run once the loop reaches break.",
            },
            {
              id: "b",
              text: "`continue` ends the whole loop.",
              explanation:
                "False. continue only ends the current iteration; the loop goes on with the next one.",
            },
            {
              id: "c",
              text: "In a `for` loop, the update (such as `i++`) still runs after a `continue`.",
              explanation:
                "True. continue skips the rest of the block, then the for loop runs its update and its test as usual.",
            },
            {
              id: "d",
              text: "In a `while` loop, a `continue` placed before the counter update can make the loop run forever.",
              explanation:
                "True. The update line is skipped along with the rest of the block, so the counter never moves on.",
            },
            {
              id: "e",
              text: "Lines after `break` in the same block still run once before the loop ends.",
              explanation: "False. break leaves the loop at once; the lines after it are skipped.",
            },
          ],
          correct: ["a", "c", "d"],
        },
        hints: [
          "Ask of each statement: does the loop end, or only this iteration?",
          "`break` leaves the loop; `continue` jumps to the next iteration. A for loop's update is part of the loop, not of the block. See the table in the section on skipping an iteration and [break](/reference/break).",
          "Three statements are true: the one about break ending the loop, and the two about what happens to the update.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "skipped-update",
        type: "fix",
        prompt:
          "This program should print the numbers from 1 to 10 that are not multiples of 4, one per line. It prints 1, 2 and 3, and then runs until Hoist stops it. Find the bug and fix it, keeping the `continue`.",
        mode: "console",
        starter: {
          "main.js":
            "let n = 1;\nwhile (n <= 10) {\n  if (n % 4 === 0) {\n    continue;\n  }\n  console.log(n);\n  n++;\n}\n",
        },
        solution: {
          "main.js":
            "let n = 1;\nwhile (n <= 10) {\n  if (n % 4 === 0) {\n    n++;\n    continue;\n  }\n  console.log(n);\n  n++;\n}\n",
        },
        wrongExample: {
          "main.js":
            "let n = 1;\nwhile (n <= 10) {\n  if (n % 4 === 0) {\n    break;\n  }\n  console.log(n);\n  n++;\n}\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "1\n2\n3\n5\n6\n7\n9\n10",
            message:
              "The console should show the numbers from 1 to 10 except 4 and 8, one per line.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "continue" },
            message: "Keep the continue, and make sure the counter still moves on when it skips.",
          },
        ],
        hints: [
          "Follow n when it reaches 4. Which lines run, and does n change?",
          "In a while loop, `continue` jumps back to the test and skips every line below it, `n++` included. The counter must move on before the skip. See the section on skipping an iteration and [infinite loop](/reference/infinite-loop).",
          "if (n % 4 === 0) {\n  n__;\n  continue;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "squeeze-spaces",
        type: "code",
        prompt:
          "Build a copy of `phrase` with every space removed, in the accumulator `squeezed`. Loop over the indexes of `phrase` with a for loop and read each character with `phrase[i]`. Use `continue` to skip the spaces, and add every other character to `squeezed`. For this phrase the result is `packtheredbag`.",
        mode: "console",
        starter: {
          "main.js":
            'const phrase = "pack the red bag";\nlet squeezed = "";\n// Loop over phrase here.\n\nconsole.log(squeezed);\n',
        },
        solution: {
          "main.js":
            'const phrase = "pack the red bag";\nlet squeezed = "";\n// Loop over phrase here.\nfor (let i = 0; i < phrase.length; i++) {\n  if (phrase[i] === " ") {\n    continue;\n  }\n  squeezed += phrase[i];\n}\n\nconsole.log(squeezed);\n',
        },
        wrongExample: {
          "main.js":
            'const phrase = "pack the red bag";\nlet squeezed = "";\nfor (let i = 0; i < phrase.length; i++) {\n  if (phrase[i] === " ") {\n    break;\n  }\n  squeezed += phrase[i];\n}\n\nconsole.log(squeezed);\n',
        },
        checks: [
          {
            type: "value",
            name: "squeezed",
            expected: "packtheredbag",
            message:
              "squeezed should hold every character of phrase except the spaces, in the same order.",
          },
          {
            type: "noHardcode",
            name: "squeezed",
            mustDeriveFrom: ["phrase"],
            message: "Build squeezed from phrase in the loop, so it changes when phrase changes.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "continue" },
            message: "Skip the spaces with continue.",
          },
        ],
        hints: [
          "The counter runs over the indexes: from 0 up to, but not including, `phrase.length`.",
          "`phrase[i]` is the character at index i. When it is a space, `continue` skips the rest of that iteration; otherwise `+=` adds it to the accumulator. See the section on skipping an iteration and [continue](/reference/continue).",
          'for (let i = 0; i < phrase.______; i++) {\n  if (phrase[i] === " ") {\n    ________;\n  }\n  squeezed += phrase[_];\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stop-at-the-wall",
        type: "code",
        prompt:
          'A wall stands in row 0 at column 6: the black cell. Starting from column 0 and moving right, colour the cells of row 0 `"skyblue"`, one per iteration. Before colouring a cell, read it with `getCell(x, 0)`. When it is `"black"`, stop the loop with `break`. The cells after the wall must stay empty.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { size, setCell, getCell } from "hoist/grid";\n\nsize(10, 3);\nsetCell(6, 0, "black"); // the wall\n// Colour row 0 up to the wall.\n',
        },
        solution: {
          "main.js":
            'import { size, setCell, getCell } from "hoist/grid";\n\nsize(10, 3);\nsetCell(6, 0, "black"); // the wall\n// Colour row 0 up to the wall.\nfor (let x = 0; x < 10; x++) {\n  if (getCell(x, 0) === "black") {\n    break;\n  }\n  setCell(x, 0, "skyblue");\n}\n',
        },
        wrongExample: {
          "main.js":
            'import { size, setCell, getCell } from "hoist/grid";\n\nsize(10, 3);\nsetCell(6, 0, "black"); // the wall\nfor (let x = 0; x < 10; x++) {\n  if (getCell(x, 0) === "black") {\n    continue;\n  }\n  setCell(x, 0, "skyblue");\n}\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["SSSSSSB..."], { S: "skyblue", B: "black" }],
            message:
              "Row 0 should be sky blue from column 0 up to the wall, with the wall still black and the cells after it empty.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "break" },
            message: "Stop the loop with break when it reaches the wall.",
          },
        ],
        hints: [
          "Each iteration should first look at the cell, then either stop or colour it.",
          '`getCell(x, y)` gives the colour of a cell exactly as it was set, or `null` for an empty cell. Compare it with `"black"` using `===`, and `break` before the `setCell` line. See the section on leaving a loop early and [break](/reference/break).',
          'for (let x = 0; x < 10; x++) {\n  if (getCell(x, 0) === "_____") {\n    _____;\n  }\n  setCell(x, 0, "skyblue");\n}',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-break-does",
      prompt: "What does `break` do inside a loop?",
      options: [
        {
          id: "a",
          text: "Ends the loop at once; the line after the loop runs next",
          explanation: "Right. No more iterations run, and the update does not run again either.",
        },
        {
          id: "b",
          text: "Skips to the next iteration",
          explanation: "No. That is continue. break ends the loop completely.",
        },
        {
          id: "c",
          text: "Pauses the loop until you press Run again",
          explanation: "No. Nothing in a loop waits for you; break simply leaves it.",
        },
        {
          id: "d",
          text: "Ends the whole program",
          explanation: "No. Only the loop ends. The lines after the loop still run.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-continue-does",
      prompt: "What does `continue` do inside a for loop?",
      options: [
        {
          id: "a",
          text: "Skips the rest of the block for this iteration, then runs the update and the test",
          explanation: "Right. The loop goes on with the next value of the counter.",
        },
        {
          id: "b",
          text: "Ends the loop",
          explanation: "No. That is break. continue keeps the loop going.",
        },
        {
          id: "c",
          text: "Runs the start part again, so the counter goes back to its first value",
          explanation: "No. The start part only ever runs once.",
        },
        {
          id: "d",
          text: "Runs the same iteration again with the same counter",
          explanation: "No. In a for loop the update still runs, so the counter moves on.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "break-at-three",
      prompt:
        "What does this print? `for (let i = 1; i <= 5; i++) { if (i === 3) { break; } console.log(i); }`",
      options: [
        {
          id: "a",
          text: "1 and 2",
          explanation:
            "Right. When i is 3 the loop ends before the console.log, so 3, 4 and 5 are never printed.",
        },
        {
          id: "b",
          text: "1, 2 and 3",
          explanation: "No. break comes before the console.log, so 3 is not printed.",
        },
        {
          id: "c",
          text: "1, 2, 4 and 5",
          explanation: "No. That is what continue would do. break stops the loop for good.",
        },
        {
          id: "d",
          text: "Nothing",
          explanation: "No. For i equal to 1 and 2 the if is false, so those are printed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "while-continue-trap",
      prompt: "Why can `continue` make a while loop run forever?",
      options: [
        {
          id: "a",
          text: "It can skip the line inside the block that changes the counter",
          explanation:
            "Right. A while loop's counter changes inside the block, and continue skips everything below it.",
        },
        {
          id: "b",
          text: "continue sets the counter back to 0",
          explanation: "No. continue never changes any variable.",
        },
        {
          id: "c",
          text: "while loops do not allow continue",
          explanation: "No. continue works in every kind of loop.",
        },
        {
          id: "d",
          text: "continue makes the condition true",
          explanation:
            "No. The condition is checked as usual; it stays true only if nothing changed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stop-at-full-stop",
      prompt:
        "You loop over the characters of a sentence and want to stop at the first full stop. What do you write when you find it?",
      options: [
        {
          id: "a",
          text: "`break`",
          explanation: "Right. break ends the loop, so no characters after the full stop are read.",
        },
        {
          id: "b",
          text: "`continue`",
          explanation:
            "No. continue only skips the full stop itself; the loop carries on with the characters after it.",
        },
        {
          id: "c",
          text: "`else`",
          explanation: "No. else is part of an if statement; it does not stop a loop.",
        },
        {
          id: "d",
          text: "Nothing: the loop stops by itself at a full stop",
          explanation: "No. A loop only stops when its test is false or it reaches break.",
        },
      ],
      correct: ["a"],
    },
  ],
});
