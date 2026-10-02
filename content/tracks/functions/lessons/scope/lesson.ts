import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "scope",
  track: "functions",
  title: "Scope and the scope chain",
  summary:
    "Work out where a name exists: global, function and block scope, how JavaScript searches outwards along the scope chain, what shadowing does, and how the call stack holds each call's variables.",
  minutes: 30,
  access: "pro",
  concepts: ["scope", "block-scope", "scope-chain", "shadowing", "call-stack"],
  glossary: [
    "scope",
    "global-scope",
    "local-variable",
    "block-scope",
    "scope-chain",
    "shadowing",
    "call-stack",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-where-names-live.mdx"),
      example: {
        files: {
          "main.js":
            'const appName = "Tally";\n\nfunction showTitle(version) {\n  const title = `${appName} ${version}`;\n  console.log(title);\n}\n\nshowTitle("v2");\nshowTitle("v3");\nconsole.log(appName); // works: appName is global\n// console.log(title); // ReferenceError: title is not defined\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "level-bonus",
        type: "code",
        prompt:
          "Every level of a game adds the same bonus, stored in the global constant `bonus`. Declare `levelScore(points)` that returns `points` plus `bonus`, reading `bonus` from the top of the file instead of typing its value. Then store `levelScore(120)` in a `const` called `firstLevel`.",
        mode: "console",
        starter: {
          "main.js":
            "const bonus = 50;\n\n// Declare levelScore(points) here.\n\n// Store levelScore(120) in firstLevel here.\n",
        },
        solution: {
          "main.js":
            "const bonus = 50;\n\n// Declare levelScore(points) here.\nfunction levelScore(points) {\n  return points + bonus;\n}\n\n// Store levelScore(120) in firstLevel here.\nconst firstLevel = levelScore(120);\n",
        },
        wrongExample: {
          "main.js":
            "const bonus = 50;\n\nfunction levelScore(points) {\n  return points + 50;\n}\n\nconst firstLevel = levelScore(120);\n",
        },
        checks: [
          {
            type: "call",
            fn: "levelScore",
            args: [120],
            expected: 170,
            message: "levelScore(120) should return the points plus the bonus.",
          },
          {
            type: "value",
            name: "firstLevel",
            expected: 170,
            message: "firstLevel should hold the score that levelScore(120) returns.",
          },
          {
            type: "noHardcode",
            name: "firstLevel",
            mustDeriveFrom: ["bonus"],
            message:
              "levelScore should read the global bonus, so the score follows when bonus changes.",
          },
        ],
        hints: [
          "The function has one parameter, but it can also use any global variable by name.",
          "Code inside a function can read names declared at the top level of the file: they are in the global scope. See the section on where names live and [global scope](/reference/global-scope).",
          "function levelScore(points) {\n  return ______ + _____;\n}\n\nconst firstLevel = levelScore(___);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-block-scope.mdx"),
      example: {
        files: {
          "main.js":
            'function describeOrder(count) {\n  let label;\n  if (count > 10) {\n    const note = "bulk order";\n    console.log(note);\n    label = "bulk";\n  } else {\n    label = "small";\n  }\n  for (let i = 1; i <= 2; i++) {\n    console.log(`check ${i}`);\n  }\n  return label;\n}\n\nconsole.log(describeOrder(25));\nconsole.log(describeOrder(3));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-multiple",
        type: "fix",
        prompt:
          "`firstMultiple(start, step)` should return the first number from `start` upwards that divides exactly by `step`, so `firstMultiple(10, 7)` returns `14`. Instead the program stops with `ReferenceError: n is not defined`. Fix the function so that the number it found is still available where it is returned.",
        mode: "console",
        starter: {
          "main.js":
            "function firstMultiple(start, step) {\n  for (let n = start; n <= 100; n++) {\n    if (n % step === 0) {\n      break;\n    }\n  }\n  return n;\n}\n\nconsole.log(firstMultiple(10, 7));\n",
        },
        solution: {
          "main.js":
            "function firstMultiple(start, step) {\n  for (let n = start; n <= 100; n++) {\n    if (n % step === 0) {\n      return n;\n    }\n  }\n}\n\nconsole.log(firstMultiple(10, 7));\n",
        },
        checks: [
          {
            type: "call",
            fn: "firstMultiple",
            args: [10, 7],
            expected: 14,
            message: "firstMultiple(10, 7) should return the first multiple of 7 from 10 upwards.",
          },
          {
            type: "call",
            fn: "firstMultiple",
            args: [20, 5],
            expected: 20,
            message:
              "When start itself divides exactly by step, firstMultiple should return start.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "14",
            message: "The program should run to the end and print the number it found.",
          },
        ],
        hints: [
          "Where is `n` declared, and where is the line that uses it?",
          "A variable declared in a `for` head exists only inside that loop: that is block scope. Either return from inside the loop, or declare the variable before it. See the section on block scope and [block scope](/reference/block-scope).",
          "    if (n % step === 0) {\n      ______ n;\n    }",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-scope-chain.mdx"),
      example: {
        files: {
          "main.js":
            'const label = "outer";\nlet total = 0;\n\nfunction addPoints(points) {\n  const label = "inner";\n  total = total + points;\n  console.log(label, total);\n}\n\nfunction playRound(bonus) {\n  const base = 10;\n  addPoints(base + bonus);\n}\n\nplayRound(5);\nplayRound(0);\nconsole.log(label, total);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-visits",
        type: "code",
        prompt:
          "`visits` starts at 0 in the global scope. Declare `recordVisit()` so that each call adds 1 to that global `visits`. The program calls it three times, so `visits` should end up as 3 and the last line should print `Visits: 3`.",
        mode: "console",
        starter: {
          "main.js":
            'let visits = 0;\n\n// Declare recordVisit here.\n\nrecordVisit();\nrecordVisit();\nrecordVisit();\nconsole.log("Visits:", visits);\n',
        },
        solution: {
          "main.js":
            'let visits = 0;\n\n// Declare recordVisit here.\nfunction recordVisit() {\n  visits = visits + 1;\n}\n\nrecordVisit();\nrecordVisit();\nrecordVisit();\nconsole.log("Visits:", visits);\n',
        },
        wrongExample: {
          "main.js":
            'let visits = 0;\n\nfunction recordVisit() {\n  let visits = 0;\n  visits = visits + 1;\n}\n\nrecordVisit();\nrecordVisit();\nrecordVisit();\nconsole.log("Visits:", visits);\n',
        },
        checks: [
          {
            type: "value",
            name: "visits",
            expected: 3,
            message: "After three calls, the global visits should be 3.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Visits: 3",
            message: "The last line should print the label and the number of visits.",
          },
        ],
        hints: [
          "The body needs one line that changes `visits`. Should that line declare anything?",
          "A line with `let` or `const` makes a new local variable that shadows the global one. A plain assignment follows the scope chain out to the global. See the section on the scope chain and [shadowing](/reference/shadowing).",
          "function recordVisit() {\n  ______ = ______ + 1;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "three-words",
        type: "predict",
        prompt:
          "Three variables in this program share the name `word`, each in its own scope. Type the four lines it prints, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const word = "outside";\n\nfunction show() {\n  const word = "inside";\n  console.log(word);\n}\n\nshow();\nfor (let i = 0; i < 2; i++) {\n  const word = `loop ${i}`;\n  console.log(word);\n}\nconsole.log(word);\n',
        },
        solution: {
          "main.js":
            'const word = "outside";\n\nfunction show() {\n  const word = "inside";\n  console.log(word);\n}\n\nshow();\nfor (let i = 0; i < 2; i++) {\n  const word = `loop ${i}`;\n  console.log(word);\n}\nconsole.log(word);\n',
        },
        answer: "inside\nloop 0\nloop 1\noutside",
        wrongAnswer: "inside\nloop 0\nloop 1\nloop 1",
        hints: [
          "For each `console.log(word)`, find the closest `word` that line can see.",
          "An inner declaration shadows the outer one only inside its own block or function. Once that block ends, the outer name is visible again. See the section on the scope chain and [shadowing](/reference/shadowing).",
          "i_____\nloop _\nloop _\no______",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-multiples",
        type: "code",
        prompt:
          "Declare `countMultiples(limit, step)` that returns how many whole numbers from 1 up to and including `limit` divide exactly by `step` (that is, `n % step` is `0`). Keep the counter as a local variable inside the function, so that every call starts again from 0.",
        mode: "console",
        starter: {
          "main.js":
            "// Declare countMultiples(limit, step) here.\n\nconsole.log(countMultiples(10, 2));\nconsole.log(countMultiples(10, 5));\n",
        },
        solution: {
          "main.js":
            "// Declare countMultiples(limit, step) here.\nfunction countMultiples(limit, step) {\n  let count = 0;\n  for (let n = 1; n <= limit; n++) {\n    if (n % step === 0) {\n      count = count + 1;\n    }\n  }\n  return count;\n}\n\nconsole.log(countMultiples(10, 2));\nconsole.log(countMultiples(10, 5));\n",
        },
        wrongExample: {
          "main.js":
            "let count = 0;\n\nfunction countMultiples(limit, step) {\n  for (let n = 1; n <= limit; n++) {\n    if (n % step === 0) {\n      count = count + 1;\n    }\n  }\n  return count;\n}\n\nconsole.log(countMultiples(10, 2));\nconsole.log(countMultiples(10, 5));\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "5\n2",
            message:
              "Each call should count from zero, so the two lines should show the count for 2 and then the count for 5.",
          },
          {
            type: "call",
            fn: "countMultiples",
            args: [7, 7],
            expected: 1,
            message: "countMultiples(7, 7) should count only 7 itself.",
          },
          {
            type: "call",
            fn: "countMultiples",
            args: [3, 4],
            expected: 0,
            message: "When step is larger than limit, nothing divides exactly, so the count is 0.",
          },
        ],
        hints: [
          "Start a counter at 0, loop from 1 to `limit`, and add 1 each time the remainder is 0.",
          "Declare the counter inside the function body. Each call then gets a fresh local variable that starts at 0. See the section on where names live and [local variable](/reference/local-variable).",
          "function countMultiples(limit, step) {\n  let _____ = 0;\n  for (let n = 1; n <= _____; n++) {\n    if (n % ____ === 0) {\n      count = count + 1;\n    }\n  }\n  return _____;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-scope-is",
      prompt: "What is the scope of a variable?",
      options: [
        {
          id: "a",
          text: "The part of the program where its name can be used",
          explanation: "Right. Outside its scope, the name does not exist.",
        },
        {
          id: "b",
          text: "The type of value it holds",
          explanation: "No. That is its type. Scope is about where the name is visible.",
        },
        {
          id: "c",
          text: "How many times it has been changed",
          explanation: "No. Scope does not count changes; it is a region of code.",
        },
        {
          id: "d",
          text: "The line where it was declared",
          explanation:
            "Not quite. The declaration's position decides the scope, but the scope is the whole region where the name works.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "const-in-if",
      prompt:
        'A function contains `if (ok) { const message = "yes"; }` and, after the `if`, `console.log(message);`. What happens when that line runs?',
      options: [
        {
          id: "a",
          text: "The program stops with a ReferenceError",
          explanation:
            "Right. `message` was declared inside the if block, so it does not exist after the block.",
        },
        {
          id: "b",
          text: "It prints `yes`",
          explanation: "No. Block scope means the name disappears when its block ends.",
        },
        {
          id: "c",
          text: "It prints `undefined`",
          explanation:
            "No. The name does not exist at all there, which is an error, not undefined.",
        },
        {
          id: "d",
          text: "It prints an empty line",
          explanation: "No. JavaScript cannot find any `message` on the scope chain, so it stops.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reading-globals",
      prompt: "Can code inside a function read a `const` declared at the top level of the file?",
      options: [
        {
          id: "a",
          text: "Yes: the search follows the scope chain out to the global scope",
          explanation: "Right. Inner scopes can see outer ones.",
        },
        {
          id: "b",
          text: "No: functions can only use their parameters",
          explanation: "No. Functions can also read any name from the scopes around them.",
        },
        {
          id: "c",
          text: "Only if it is passed in as an argument",
          explanation:
            "No. Passing values in is often clearer, but a function can read globals directly.",
        },
        {
          id: "d",
          text: "Only before the function is called for the first time",
          explanation: "No. Every call can read it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "shadowed-n",
      prompt: "What does this print? `let n = 1; function f() { let n = 2; } f(); console.log(n);`",
      options: [
        {
          id: "a",
          text: "`1`",
          explanation:
            "Right. The `let n` inside f is a new local variable that shadows the global one; the global n never changes.",
        },
        {
          id: "b",
          text: "`2`",
          explanation:
            "No. Writing `let` inside f created a separate n that disappears when f ends.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. The global n was set to 1 and nothing changed it.",
        },
        {
          id: "d",
          text: "A ReferenceError",
          explanation: "No. The global n exists, so the last line can read it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stack-while-b-runs",
      prompt: "Function `a` calls function `b`. While `b` is running, what is on the call stack?",
      options: [
        {
          id: "a",
          text: "Both calls: `b` on top, and `a` below it, waiting",
          explanation: "Right. `a` carries on from where it left off once `b` returns.",
        },
        {
          id: "b",
          text: "Only `b`, because `a` has finished",
          explanation: "No. `a` has not finished; it is waiting for `b` to return.",
        },
        {
          id: "c",
          text: "Only `a`, because `b` is inside it",
          explanation: "No. Every running call has its own frame on the stack.",
        },
        {
          id: "d",
          text: "Nothing: the stack only fills up when there is an error",
          explanation: "No. The stack always holds the calls that are running right now.",
        },
      ],
      correct: ["a"],
    },
  ],
});
