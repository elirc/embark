import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "if-else",
  track: "decisions-and-loops",
  title: "if, else if, else",
  summary:
    "Run a block only when a condition is true, choose between branches with else and else if, and put the branches in an order that works.",
  minutes: 30,
  access: "pro",
  concepts: ["conditionals", "if-statements", "blocks", "comparison-operators"],
  glossary: ["if-statement", "condition", "block", "branch"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-making-a-choice.mdx"),
      example: {
        files: {
          "main.js":
            'const temperature = 31;\nconsole.log("Checking the weather...");\nif (temperature > 28) {\n  console.log("Bring water.");\n  console.log("Find some shade.");\n}\nconsole.log("Have a good day.");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "frost-warning",
        type: "code",
        prompt:
          "Tonight's forecast is in `temperature`. When it is below 0, the program should print `Frost warning: cover the plants.` before the closing line. Add an if statement above the last line, so the warning only appears when it is cold enough.",
        mode: "console",
        starter: {
          "main.js":
            'const temperature = -3;\n// Add your if statement below.\n\nconsole.log("Forecast done.");\n',
        },
        solution: {
          "main.js":
            'const temperature = -3;\n// Add your if statement below.\nif (temperature < 0) {\n  console.log("Frost warning: cover the plants.");\n}\nconsole.log("Forecast done.");\n',
        },
        wrongExample: {
          "main.js":
            'const temperature = -3;\nif (temperature > 0) {\n  console.log("Frost warning: cover the plants.");\n}\nconsole.log("Forecast done.");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Frost warning: cover the plants.\nForecast done.",
            message:
              "For a temperature below 0, the console should show the warning and then the closing line.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "if" },
            message: "Print the warning inside an if statement, so it only appears in the cold.",
          },
        ],
        hints: [
          "Which question do you need to ask about `temperature`? Write it as a comparison.",
          "`if (condition) { ... }` runs the lines in its block only when the condition is true. The lines after the block always run. See the section on making a choice and [if statement](/reference/if-statement).",
          'if (temperature _ 0) {\n  console.log("Frost warning: cover the plants.");\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-else-and-else-if.mdx"),
      example: {
        files: {
          "main.js":
            'const grams = 640;\nif (grams <= 100) {\n  console.log("Letter rate");\n} else if (grams <= 500) {\n  console.log("Small parcel");\n} else if (grams <= 2000) {\n  console.log("Medium parcel");\n} else {\n  console.log("Too heavy for the counter");\n}\n\nconst age = 9;\nlet price = 12;\nif (age < 16) {\n  price = 6;\n}\nconsole.log(`Ticket: ${price} coins`);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "speed-sign",
        type: "order",
        prompt:
          "Put the lines in order to build a speed sign. Above 50 it shows `Slow down`, above 30 it shows `Good pace`, and anything slower shows `Speed up`. For a speed of 64 the program prints `Slow down`.",
        mode: "console",
        lines: [
          "const speed = 64;",
          "if (speed > 50) {",
          '  console.log("Slow down");',
          "} else if (speed > 30) {",
          '  console.log("Good pace");',
          "} else {",
          '  console.log("Speed up");',
          "}",
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6, 7]],
        wrongOrder: [0, 1, 4, 3, 2, 5, 6, 7],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Slow down",
            message: "The sign should show the message for a speed above 50.",
          },
        ],
        hints: [
          "Start with the variable, then the first condition. Each message goes straight after the line that opens its block.",
          "A chain reads `if (...) { } else if (...) { } else { }`, and each message sits inside the block of its own condition. See the section on else and else if and [branch](/reference/branch).",
          "const speed = 64;\nif (speed > 50) {\n  ...\n} else if (speed > 30) {\n  ...\n} else {\n  ...\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fuel-gauge",
        type: "code",
        prompt:
          'The circle on the canvas is a fuel gauge, drawn in the colour stored in `gaugeColor`. Below the comment, add an if statement with an `else if`, so that `gaugeColor` becomes `"red"` when `fuel` is below 20 and `"orange"` when it is below 50. From 50 upwards it stays `"green"`. Then try other values for `fuel` and watch the colour change.',
        mode: "canvas",
        starter: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\nconst fuel = 12;\nlet gaugeColor = "green";\n// Change gaugeColor here.\n\ncolor(gaugeColor);\ncircle(60);\n',
        },
        solution: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\nconst fuel = 12;\nlet gaugeColor = "green";\n// Change gaugeColor here.\nif (fuel < 20) {\n  gaugeColor = "red";\n} else if (fuel < 50) {\n  gaugeColor = "orange";\n}\n\ncolor(gaugeColor);\ncircle(60);\n',
        },
        wrongExample: {
          "main.js":
            'import { circle, color } from "hoist/pen";\n\nconst fuel = 12;\nlet gaugeColor = "green";\nif (fuel < 50) {\n  gaugeColor = "orange";\n} else if (fuel < 20) {\n  gaugeColor = "red";\n}\n\ncolor(gaugeColor);\ncircle(60);\n',
        },
        checks: [
          {
            type: "value",
            name: "gaugeColor",
            expected: "red",
            message: "gaugeColor should be red when the fuel is below 20.",
          },
          {
            type: "noHardcode",
            name: "gaugeColor",
            mustDeriveFrom: ["fuel"],
            message:
              "Choose gaugeColor by comparing fuel, so the colour changes when fuel changes.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [{ fn: "color", args: ["red"] }, { fn: "circle" }],
            message: "The gauge should be drawn in the colour stored in gaugeColor.",
          },
        ],
        hints: [
          "Which colour should you test for first: the one for the lowest fuel, or the one in the middle?",
          "In an `else if` chain the first true condition wins, so put the narrowest condition first. Reassign the `let` variable inside each block. See the section on else and else if and [branch](/reference/branch).",
          'if (fuel < __) {\n  gaugeColor = "___";\n} else if (fuel < __) {\n  gaugeColor = "______";\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bus-stop",
        type: "predict",
        prompt:
          "Read the program and type everything it prints, one line per line of output. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const minutesLate = 7;\nif (minutesLate > 10) {\n  console.log("Call ahead");\n} else if (minutesLate > 5) {\n  console.log("Walk faster");\n} else if (minutesLate > 0) {\n  console.log("Nearly on time");\n} else {\n  console.log("On time");\n}\nconsole.log("Bus stop reached");\n',
        },
        solution: {
          "main.js":
            'const minutesLate = 7;\nif (minutesLate > 10) {\n  console.log("Call ahead");\n} else if (minutesLate > 5) {\n  console.log("Walk faster");\n} else if (minutesLate > 0) {\n  console.log("Nearly on time");\n} else {\n  console.log("On time");\n}\nconsole.log("Bus stop reached");\n',
        },
        answer: "Walk faster\nBus stop reached",
        wrongAnswer: "Walk faster\nNearly on time\nBus stop reached",
        hints: [
          "Test the conditions from the top, one at a time, with `minutesLate` as 7.",
          "Only the block of the first true condition runs; the rest of the chain is skipped. The line after the chain always runs. See the section on else and else if and [if statement](/reference/if-statement).",
          "Walk ______\nBus stop reached",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "medal",
        type: "fix",
        prompt:
          "Points of 90 or more win `gold`, 60 or more win `silver`, and anything less wins `bronze`. This program gives 95 points a silver medal. Fix it so that only one of the two tests can set the medal, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const points = 95;\nlet medal = "bronze";\nif (points >= 90) {\n  medal = "gold";\n}\nif (points >= 60) {\n  medal = "silver";\n}\nconsole.log(`Medal: ${medal}`);\n',
        },
        solution: {
          "main.js":
            'const points = 95;\nlet medal = "bronze";\nif (points >= 90) {\n  medal = "gold";\n} else if (points >= 60) {\n  medal = "silver";\n}\nconsole.log(`Medal: ${medal}`);\n',
        },
        checks: [
          {
            type: "value",
            name: "medal",
            expected: "gold",
            message: "With 95 points, medal should be gold.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Medal: gold",
            message: "The console should show the medal after the label.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "else" },
            message: "Join the two tests into one chain with else if, so only one of them can run.",
          },
        ],
        hints: [
          "With 95 points, which blocks run? Follow the program line by line and watch `medal`.",
          "Two separate if statements are both tested, so the second can overwrite the first. A chain with `else if` runs at most one block. See the section on else and else if and [branch](/reference/branch).",
          'if (points >= 90) {\n  medal = "gold";\n} ____ __ (points >= 60) {\n  medal = "silver";\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parking-fee",
        type: "blanks",
        prompt:
          "Parking is free for up to 1 hour. More than 1 hour costs 4 coins, and more than 4 hours costs 10 coins. Fill in the two blanks so that the two conditions form one chain and only one of them can set the fee.",
        mode: "console",
        starter: {
          "main.js":
            "const hoursParked = 1;\nlet fee = 0;\n{{first}} (hoursParked > 4) {\n  fee = 10;\n} {{second}} (hoursParked > 1) {\n  fee = 4;\n}\nconsole.log(`Parking fee: ${fee} coins`);\n",
        },
        solution: {
          "main.js":
            "const hoursParked = 1;\nlet fee = 0;\nif (hoursParked > 4) {\n  fee = 10;\n} else if (hoursParked > 1) {\n  fee = 4;\n}\nconsole.log(`Parking fee: ${fee} coins`);\n",
        },
        blanks: [
          { id: "first", answer: "if" },
          { id: "second", answer: "else if" },
        ],
        wrongExample: {
          "main.js":
            "const hoursParked = 1;\nlet fee = 0;\nif (hoursParked > 4) {\n  fee = 10;\n} else {\n  fee = 4;\n}\nconsole.log(`Parking fee: ${fee} coins`);\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Parking fee: 0 coins",
            message: "For 1 hour, the console should show a fee of 0 coins.",
          },
          {
            type: "noHardcode",
            name: "fee",
            mustDeriveFrom: ["hoursParked"],
            message: "The fee should change when hoursParked changes.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "else" },
            message:
              "Join the two conditions into one chain with else if, so only one branch can set the fee.",
          },
        ],
        hints: [
          "The first blank starts the if statement. The second blank must join on a new condition.",
          "`else` on its own takes no condition. To test another condition after the first one fails, write `else if`. See the section on else and else if and [if statement](/reference/if-statement).",
          "__ (hoursParked > 4) {\n  fee = 10;\n} ____ __ (hoursParked > 1) {\n  fee = 4;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "when-block-runs",
      prompt: "When does the block of `if (x > 5) { ... }` run?",
      options: [
        {
          id: "a",
          text: "Only when `x > 5` is true",
          explanation: "Right. A false condition skips the whole block.",
        },
        {
          id: "b",
          text: "Always, once",
          explanation: "No. That is what a line outside the if statement does.",
        },
        {
          id: "c",
          text: "Only when `x` is exactly 5",
          explanation: "No. `x > 5` is false when x is 5; it asks whether x is greater.",
        },
        {
          id: "d",
          text: "Only when `x > 5` is false",
          explanation: "No. That is when an `else` block would run.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "how-many-blocks",
      prompt: "In one `if ... else if ... else` chain, how many blocks can run?",
      options: [
        {
          id: "a",
          text: "Exactly one",
          explanation:
            "Right. The first true condition wins, and the final `else` catches the rest, so one block always runs.",
        },
        {
          id: "b",
          text: "Every block whose condition is true",
          explanation:
            "No. That happens with separate if statements. A chain stops at the first true condition.",
        },
        {
          id: "c",
          text: "Two: the if block and the else block",
          explanation: "No. The else block only runs when no condition above it was true.",
        },
        {
          id: "d",
          text: "None, if the first condition is false",
          explanation: "No. When the first condition is false, the next one is tested.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "chain-output",
      prompt:
        'What does this print? `const n = 15; if (n > 10) { console.log("A"); } else if (n > 5) { console.log("B"); }`',
      options: [
        {
          id: "a",
          text: "`A`",
          explanation: "Right. `n > 10` is true, so its block runs and the rest is skipped.",
        },
        {
          id: "b",
          text: "`A` and then `B`",
          explanation:
            "No. `n > 5` is also true, but it is never tested, because an earlier branch already won.",
        },
        {
          id: "c",
          text: "`B`",
          explanation: "No. The conditions are tested from the top, and the first one is true.",
        },
        {
          id: "d",
          text: "Nothing",
          explanation: "No. 15 is greater than 10, so the first block runs.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "narrow-first",
      prompt: "Why should the narrowest condition come first in an `else if` chain?",
      options: [
        {
          id: "a",
          text: "Because the first true condition wins and the rest are skipped",
          explanation:
            "Right. A wide condition placed first would catch values meant for a narrower branch below it.",
        },
        {
          id: "b",
          text: "Because JavaScript tests the conditions from the bottom up",
          explanation: "No. It tests them from the top down.",
        },
        {
          id: "c",
          text: "Because `else if` only works with small numbers",
          explanation: "No. `else if` takes any condition.",
        },
        {
          id: "d",
          text: "It does not matter; any order gives the same result",
          explanation:
            "No. A 50-gram letter tested against `grams <= 2000` first would be charged as a parcel.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stray-semicolon",
      prompt: 'What goes wrong in `if (open); { console.log("Welcome"); }`?',
      options: [
        {
          id: "a",
          text: "The semicolon ends the if statement, so the block runs every time",
          explanation:
            "Right. The if statement is empty, and the block after it is just ordinary code.",
        },
        {
          id: "b",
          text: "Nothing; it works like any other if statement",
          explanation: "No. The semicolon cuts the block off from the condition.",
        },
        {
          id: "c",
          text: "The block runs twice",
          explanation: "No. It runs once, but whether `open` is true or not.",
        },
        {
          id: "d",
          text: "JavaScript stops with a SyntaxError",
          explanation: "No. It is valid code, which is exactly why this bug is hard to spot.",
        },
      ],
      correct: ["a"],
    },
  ],
});
