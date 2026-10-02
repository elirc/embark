import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "switch-and-conditional",
  track: "decisions-and-loops",
  title: "switch and the conditional operator",
  summary:
    "Match one value against a list of cases with switch and break, use fall-through on purpose, and pick between two values in one expression with the conditional operator.",
  minutes: 30,
  access: "pro",
  concepts: ["switch", "conditional-operator", "conditionals", "strict-equality"],
  glossary: [
    "switch-statement",
    "break",
    "fall-through",
    "conditional-operator",
    "strict-equality",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-switch.mdx"),
      example: {
        files: {
          "main.js":
            'const planet = "Mars";\nswitch (planet) {\n  case "Mercury":\n    console.log("Closest to the Sun");\n    break;\n  case "Mars":\n    console.log("The red planet");\n    break;\n  case "Saturn":\n    console.log("Famous for its rings");\n    break;\n  default:\n    console.log("Not on this chart yet");\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shape-sides",
        type: "code",
        prompt:
          'Use a switch on `shape` to set `sides`: `"triangle"` has 3, `"square"` has 4 and `"hexagon"` has 6. Any other shape keeps 0. End each case with `break`. With the starting value, the console shows `A triangle has 3 sides.`',
        mode: "console",
        starter: {
          "main.js":
            'const shape = "triangle";\nlet sides = 0;\n// Write your switch here.\n\nconsole.log(`A ${shape} has ${sides} sides.`);\n',
        },
        solution: {
          "main.js":
            'const shape = "triangle";\nlet sides = 0;\n// Write your switch here.\nswitch (shape) {\n  case "triangle":\n    sides = 3;\n    break;\n  case "square":\n    sides = 4;\n    break;\n  case "hexagon":\n    sides = 6;\n    break;\n}\nconsole.log(`A ${shape} has ${sides} sides.`);\n',
        },
        wrongExample: {
          "main.js":
            'const shape = "triangle";\nlet sides = 0;\nswitch (shape) {\n  case "triangle":\n    sides = 3;\n  case "square":\n    sides = 4;\n  case "hexagon":\n    sides = 6;\n}\nconsole.log(`A ${shape} has ${sides} sides.`);\n',
        },
        checks: [
          {
            type: "value",
            name: "sides",
            expected: 3,
            message: "For a triangle, sides should be 3.",
          },
          {
            type: "noHardcode",
            name: "sides",
            mustDeriveFrom: ["shape"],
            message: "sides should come from the switch, so it changes when shape changes.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "switch" },
            message: "Choose the number of sides with a switch statement.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "A triangle has 3 sides.",
            message: "The console should show the sentence with the number of sides.",
          },
        ],
        hints: [
          "Write one `case` per shape. Each one sets `sides` and then leaves the switch.",
          'A case reads `case "value":`, then its lines, then `break;`. Without `break`, the program carries on into the next case. See the section on switch and [switch statement](/reference/switch-statement).',
          'switch (_____) {\n  case "triangle":\n    sides = _;\n    break;\n  case "______":\n    sides = _;\n    break;\n  ...\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-fall-through.mdx"),
      example: {
        files: {
          "main.js":
            'const day = "Sunday";\nswitch (day) {\n  case "Saturday":\n  case "Sunday":\n    console.log("Weekend timetable");\n    break;\n  case "Friday":\n    console.log("Late buses tonight");\n    break;\n  default:\n    console.log("Weekday timetable");\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "size-labels",
        type: "predict",
        prompt:
          "Read the program and type everything it prints, one line per line of output. Look carefully for each `break`. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const size = "M";\nswitch (size) {\n  case "S":\n    console.log("Small");\n  case "M":\n    console.log("Medium");\n  case "L":\n    console.log("Large");\n    break;\n  default:\n    console.log("Unknown size");\n}\n',
        },
        solution: {
          "main.js":
            'const size = "M";\nswitch (size) {\n  case "S":\n    console.log("Small");\n  case "M":\n    console.log("Medium");\n  case "L":\n    console.log("Large");\n    break;\n  default:\n    console.log("Unknown size");\n}\n',
        },
        answer: "Medium\nLarge",
        wrongAnswer: "Medium",
        hints: [
          "Find the case that matches, then follow the lines down. Where is the first `break` after it?",
          "After a match, every line below runs, through the cases that follow, until a `break` or the end of the switch. See the section on fall-through and [fall-through](/reference/fall-through).",
          "Medium\n_____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "menu-keys",
        type: "fix",
        prompt:
          "The key a player pressed arrives as text in `pressed`. Pressing 2 should open the settings, but the program prints `Unknown key`. Fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const pressed = "2";\nlet action = "Unknown key";\nswitch (pressed) {\n  case 1:\n    action = "Start game";\n    break;\n  case 2:\n    action = "Open settings";\n    break;\n  case 3:\n    action = "Quit";\n    break;\n}\nconsole.log(action);\n',
        },
        solution: {
          "main.js":
            'const pressed = "2";\nlet action = "Unknown key";\nswitch (Number(pressed)) {\n  case 1:\n    action = "Start game";\n    break;\n  case 2:\n    action = "Open settings";\n    break;\n  case 3:\n    action = "Quit";\n    break;\n}\nconsole.log(action);\n',
        },
        checks: [
          {
            type: "value",
            name: "action",
            expected: "Open settings",
            message: "When 2 is pressed, action should be the settings entry.",
          },
          {
            type: "noHardcode",
            name: "action",
            mustDeriveFrom: ["pressed"],
            message:
              "action should still come from the switch, so it changes with the key pressed.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Open settings",
            message: "The console should show the action for the key that was pressed.",
          },
        ],
        hints: [
          "What type is `pressed`? What type are the values after each `case`?",
          'A switch compares with strict equality, so the string `"2"` never matches the number `2`. See the section on fall-through and [strict equality](/reference/strict-equality).',
          "switch (______(pressed)) {",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-conditional-operator.mdx"),
      example: {
        files: {
          "main.js":
            'const stock = 0;\nconst label = stock > 0 ? "In stock" : "Sold out";\nconsole.log(label);\n\nconst count = 1;\nconsole.log(`You have ${count} new ${count === 1 ? "message" : "messages"}.`);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "locker-card",
        type: "code",
        prompt:
          'A card shows whether a locker is locked. Below the comment, declare a `const` called `lockerStatus` with the conditional operator: `"Locked"` when `isLocked` is true, and `"Open"` when it is not. The last line draws the card with it, so you do not need to change it. (The curly brackets in that line list the card\'s fields; you will build your own in track 4.) Then change `isLocked` to `false` and run it again.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst lockerNumber = 12;\nconst isLocked = true;\n// Declare lockerStatus here.\n\nrender({ title: `Locker ${lockerNumber}`, status: lockerStatus });\n',
        },
        solution: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst lockerNumber = 12;\nconst isLocked = true;\n// Declare lockerStatus here.\nconst lockerStatus = isLocked ? "Locked" : "Open";\n\nrender({ title: `Locker ${lockerNumber}`, status: lockerStatus });\n',
        },
        wrongExample: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst lockerNumber = 12;\nconst isLocked = true;\nconst lockerStatus = isLocked ? "Open" : "Locked";\n\nrender({ title: `Locker ${lockerNumber}`, status: lockerStatus });\n',
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ status: "Locked" }],
            message: "While the locker is locked, the card should show the status Locked.",
          },
          {
            type: "noHardcode",
            name: "lockerStatus",
            mustDeriveFrom: ["isLocked"],
            message: "lockerStatus should change when isLocked changes.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "?:" },
            message: "Choose the status with the conditional operator.",
          },
        ],
        hints: [
          "The condition is `isLocked` itself. Which value goes after the `?`, and which after the `:`?",
          "`condition ? valueIfTruthy : valueOtherwise` gives back one of two values, which you can store in a `const`. See the section on the conditional operator and [conditional operator](/reference/conditional-operator).",
          'const lockerStatus = ________ ? "______" : "____";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "plural-word",
        type: "blanks",
        prompt:
          "Fill in the blanks so the word changes with the number: `1 apple`, but `3 apples`. The first blank is the condition, and the second is the symbol that comes straight after it.",
        mode: "console",
        starter: {
          "main.js":
            'const apples = 1;\nconst word = {{condition}} {{symbol}} "apple" : "apples";\nconsole.log(`${apples} ${word}`);\n',
        },
        solution: {
          "main.js":
            'const apples = 1;\nconst word = apples === 1 ? "apple" : "apples";\nconsole.log(`${apples} ${word}`);\n',
        },
        blanks: [
          { id: "condition", answer: "apples === 1" },
          { id: "symbol", answer: "?" },
        ],
        wrongExample: {
          "main.js":
            'const apples = 1;\nconst word = apples > 1 ? "apple" : "apples";\nconsole.log(`${apples} ${word}`);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "1 apple",
            message: "With one apple, the console should show the word without an s.",
          },
          {
            type: "noHardcode",
            name: "word",
            mustDeriveFrom: ["apples"],
            message: "word should change when the number of apples changes.",
          },
        ],
        hints: [
          "When should the word be `apple`? Write that as a comparison.",
          "The conditional operator reads `condition ? value : otherValue`, and the first value is used when the condition is truthy. See the section on the conditional operator and [conditional operator](/reference/conditional-operator).",
          'const word = apples ___ 1 _ "apple" : "apples";',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-break-does",
      prompt: "What does `break` do inside a switch?",
      options: [
        {
          id: "a",
          text: "It leaves the switch, so no more of its lines run",
          explanation: "Right. The program carries on after the switch's closing bracket.",
        },
        {
          id: "b",
          text: "It stops the whole program",
          explanation: "No. Only the switch is left; the lines after it still run.",
        },
        {
          id: "c",
          text: "It jumps to the default block",
          explanation: "No. It jumps out of the switch altogether.",
        },
        {
          id: "d",
          text: "It skips to the next case and tests it",
          explanation:
            "No. Without a `break` the program runs on into the next case, but it never tests it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "when-default",
      prompt: "When does the `default` block of a switch run?",
      options: [
        {
          id: "a",
          text: "When no case matches",
          explanation: "Right. It works like the final `else` of an if statement.",
        },
        {
          id: "b",
          text: "Always, after the matching case",
          explanation:
            "No. It only runs after a match when the program falls through to it without a `break`.",
        },
        {
          id: "c",
          text: "Before any case is tested",
          explanation: "No. The cases are compared first.",
        },
        {
          id: "d",
          text: "Only when the value is undefined",
          explanation: "No. Any value that matches no case leads to `default`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "string-case",
      prompt: 'With `const key = "3";`, which case matches in `switch (key)`?',
      options: [
        {
          id: "a",
          text: '`case "3":`',
          explanation: "Right. Same type and same value.",
        },
        {
          id: "b",
          text: "`case 3:`",
          explanation:
            "No. Cases are compared with strict equality, and a string never equals a number.",
        },
        {
          id: "c",
          text: "Both of them",
          explanation: "No. Only the string matches; the number has a different type.",
        },
        {
          id: "d",
          text: "Neither of them",
          explanation: '`case "3":` matches, because it is the same string.',
        },
      ],
      correct: ["a"],
    },
    {
      id: "ternary-value",
      prompt: 'What does `const answer = 5 > 3 ? "yes" : "no";` store in `answer`?',
      options: [
        {
          id: "a",
          text: '`"yes"`',
          explanation: "Right. The condition is true, so the value after `?` is used.",
        },
        {
          id: "b",
          text: '`"no"`',
          explanation: "No. The value after `:` is only used when the condition is falsy.",
        },
        {
          id: "c",
          text: "`true`",
          explanation: "No. The conditional operator gives back one of its two values.",
        },
        {
          id: "d",
          text: '`"yes:no"`',
          explanation: "No. Only one of the two values is chosen.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "if-or-switch",
      prompt: "When is an if statement a better choice than a switch?",
      options: [
        {
          id: "a",
          text: "When the decision depends on a range, such as a value below 20",
          explanation:
            "Right. A switch only checks for equality, so ranges need `if` and `else if`.",
        },
        {
          id: "b",
          text: "When you match one string against a list of exact strings",
          explanation: "No. That is exactly the job a switch does neatly.",
        },
        {
          id: "c",
          text: "Never; a switch can do everything an if statement can",
          explanation: "No. A switch cannot ask questions such as `x < 20`.",
        },
        {
          id: "d",
          text: "When there are more than three cases",
          explanation: "No. The number of cases does not decide; the kind of test does.",
        },
      ],
      correct: ["a"],
    },
  ],
});
