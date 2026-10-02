import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "booleans-and-comparisons",
  track: "decisions-and-loops",
  title: "Booleans and comparisons",
  summary:
    "Ask questions about values with comparison operators, compare with strict equality, and store the true or false answers in variables.",
  minutes: 25,
  access: "pro",
  concepts: ["booleans", "comparison-operators", "strict-equality", "types"],
  glossary: ["boolean", "comparison-operator", "strict-equality"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-true-or-false.mdx"),
      example: {
        files: {
          "main.js":
            "const battery = 64;\nconsole.log(battery > 20);\nconsole.log(battery < 10);\nconst canStream = battery >= 30;\nconsole.log(canStream);\nconsole.log(typeof canStream);\n",
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "low-battery",
        type: "code",
        prompt:
          "A phone shows a warning when its battery is below 20 percent. Declare a `const` called `isLow` that holds the result of comparing `battery` with `20`, then print `isLow`. Do not type `true` or `false` yourself: let the comparison work it out.",
        mode: "console",
        starter: { "main.js": "const battery = 15;\n// Declare isLow below, then print it.\n" },
        solution: {
          "main.js":
            "const battery = 15;\n// Declare isLow below, then print it.\nconst isLow = battery < 20;\nconsole.log(isLow);\n",
        },
        wrongExample: {
          "main.js": "const battery = 15;\nconst isLow = battery > 20;\nconsole.log(isLow);\n",
        },
        checks: [
          {
            type: "value",
            name: "isLow",
            expected: true,
            message: "isLow should be true when the battery is below 20.",
          },
          {
            type: "noHardcode",
            name: "isLow",
            mustDeriveFrom: ["battery"],
            message:
              "Work isLow out by comparing battery with 20, so it changes when battery changes.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "true",
            message: "The console should show the value of isLow.",
          },
          {
            type: "custom",
            name: "logsTypes",
            args: [["boolean"]],
            message: "Print isLow itself, which is a boolean, not text in quotes.",
          },
        ],
        hints: [
          "Which operator asks whether the left side is smaller than the right side?",
          "A comparison such as `battery > 50` gives back a boolean, which you can store in a `const` like any other value. See the section on true or false and [comparison operator](/reference/comparison-operator).",
          "const isLow = battery _ 20;\nconsole.log(_____);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-equal-or-not.mdx"),
      example: {
        files: {
          "main.js":
            'const pin = 4071;\nconsole.log(pin === 4071);\nconsole.log(pin !== 4071);\nconsole.log("Oslo" === "Oslo");\nconsole.log("Oslo" === "oslo");\n\nconst typed = "5";\nconsole.log(typed === 5);\nconsole.log(Number(typed) === 5);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "same-or-not",
        type: "predict",
        prompt:
          "Read the program and choose what it prints. Pay close attention to quotes and capital letters. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const code = "42";\nconsole.log(code === 42);\nconsole.log(code !== "42");\nconsole.log(Number(code) === 42);\nconsole.log("Ada" === "ada");\n',
        },
        solution: {
          "main.js":
            'const code = "42";\nconsole.log(code === 42);\nconsole.log(code !== "42");\nconsole.log(Number(code) === 42);\nconsole.log("Ada" === "ada");\n',
        },
        answer: "false\nfalse\ntrue\nfalse",
        answerMode: "choose",
        options: [
          "true\nfalse\ntrue\nfalse",
          "false\nfalse\ntrue\nfalse",
          "false\ntrue\ntrue\nfalse",
          "true\nfalse\ntrue\ntrue",
        ],
        wrongAnswer: "true\nfalse\ntrue\nfalse",
        hints: [
          "Is `code` a number or a string? Look at how it is written on the first line.",
          "`===` is only true when the type and the value both match, and capitals count in strings. `!==` is the opposite of `===`. See the section on equal or not and [strict equality](/reference/strict-equality).",
          "false\n_____\ntrue\n_____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ticket-check",
        type: "fix",
        prompt:
          "This program should compare the scanned code with the ticket code and print `Ticket matches: false`. Instead it stops with an error. Find the bug and fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const ticketCode = "B7";\nconst scanned = "B1";\nconst matches = scanned = ticketCode;\nconsole.log("Ticket matches:", matches);\n',
        },
        solution: {
          "main.js":
            'const ticketCode = "B7";\nconst scanned = "B1";\nconst matches = scanned === ticketCode;\nconsole.log("Ticket matches:", matches);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Ticket matches: false",
            message:
              "The console should show the label followed by whether the two codes are the same.",
          },
          {
            type: "custom",
            name: "logsTypes",
            args: [["string", "boolean"]],
            message: "Print the result of the comparison, a boolean, after the label.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "===" },
            message: "Compare the two codes with strict equality.",
          },
        ],
        hints: [
          "Read the error message. Which line tries to change a `const`?",
          "A single `=` puts a value into a variable. To ask whether two values are the same, use strict equality. See the section on equal or not and [strict equality](/reference/strict-equality).",
          "const matches = scanned ___ ticketCode;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-comparing-text-and-sums.mdx"),
      example: {
        files: {
          "main.js":
            'const price = 12;\nconst count = 3;\nconst budget = 40;\nconsole.log(price * count <= budget);\nconsole.log(price * count + 5 > budget);\n\nconsole.log("apple" < "banana");\nconsole.log("Zebra" < "apple");\nconsole.log("10" < "9");\nconsole.log(Number("10") < Number("9"));\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "afford-it",
        type: "code",
        prompt:
          "You want to buy `count` tickets at `price` coins each. Declare a `const` called `canAfford` that is `true` when the total cost is at most `budget`, and `false` otherwise. Spending exactly the whole budget is allowed. Then print it after a label, so the console shows `Can afford: true`.",
        mode: "console",
        starter: {
          "main.js":
            "const price = 10;\nconst count = 4;\nconst budget = 40;\n// Declare canAfford below, then print it after the label.\n",
        },
        solution: {
          "main.js":
            'const price = 10;\nconst count = 4;\nconst budget = 40;\n// Declare canAfford below, then print it after the label.\nconst canAfford = price * count <= budget;\nconsole.log("Can afford:", canAfford);\n',
        },
        wrongExample: {
          "main.js":
            'const price = 10;\nconst count = 4;\nconst budget = 40;\nconst canAfford = price * count < budget;\nconsole.log("Can afford:", canAfford);\n',
        },
        checks: [
          {
            type: "value",
            name: "canAfford",
            expected: true,
            message: "canAfford should be true when the total cost is exactly the budget.",
          },
          {
            type: "noHardcode",
            name: "canAfford",
            mustDeriveFrom: ["price", "count", "budget"],
            message:
              "Work canAfford out from price, count and budget, so it changes when they change.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Can afford: true",
            message: "The console should show the label and then the value of canAfford.",
          },
        ],
        hints: [
          "First work out the total cost, then compare it with the budget.",
          '`<=` means "at most": it is also true when both sides are equal. The arithmetic is worked out before the comparison. See the section on comparing text and sums and [comparison operator](/reference/comparison-operator).',
          'const canAfford = _____ * _____ __ budget;\nconsole.log("Can afford:", canAfford);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "password-rules",
        type: "blanks",
        prompt:
          "A new password must be at least 8 characters long and must not be the word `password`. Fill in the two comparison operators so that both lines print `true` for the password `harbour8`.",
        mode: "console",
        starter: {
          "main.js":
            'const password = "harbour8";\nconst longEnough = password.length {{atLeast}} 8;\nconst notDefault = password {{different}} "password";\nconsole.log("Long enough:", longEnough);\nconsole.log("Not the default:", notDefault);\n',
        },
        solution: {
          "main.js":
            'const password = "harbour8";\nconst longEnough = password.length >= 8;\nconst notDefault = password !== "password";\nconsole.log("Long enough:", longEnough);\nconsole.log("Not the default:", notDefault);\n',
        },
        blanks: [
          { id: "atLeast", answer: ">=" },
          { id: "different", answer: "!==" },
        ],
        wrongExample: {
          "main.js":
            'const password = "harbour8";\nconst longEnough = password.length > 8;\nconst notDefault = password !== "password";\nconsole.log("Long enough:", longEnough);\nconsole.log("Not the default:", notDefault);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Long enough: true\nNot the default: true",
            message: "Both lines should show true for this password.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "!==" },
            message: "Use the strict not-equal operator to compare the password with the word.",
          },
        ],
        hints: [
          "How many characters does `harbour8` have? Should exactly 8 count as long enough?",
          '`>=` means "at least", and `!==` asks whether two values are different. See the sections on true or false and on equal or not, and [strict equality](/reference/strict-equality).',
          'password.length _= 8\npassword __= "password"',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "at-least",
      prompt: "What does `7 >= 7` give?",
      options: [
        {
          id: "a",
          text: "`true`",
          explanation: 'Right. `>=` means "greater or equal", and 7 is equal to 7.',
        },
        {
          id: "b",
          text: "`false`",
          explanation: "No. That would be `7 > 7`. The `=` in `>=` makes equal values count.",
        },
        {
          id: "c",
          text: "`7`",
          explanation: "No. A comparison always gives back a boolean, never one of its sides.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. `>=` is a normal comparison operator, written with no space.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-is-true",
      prompt: "Which of these expressions is `true`?",
      options: [
        {
          id: "a",
          text: '`"5" === 5`',
          explanation:
            "No. One side is a string and the other a number, so strict equality says no.",
        },
        {
          id: "b",
          text: "`5 === 5`",
          explanation: "Right. Same type, same value.",
        },
        {
          id: "c",
          text: '`"Cat" === "cat"`',
          explanation: "No. Capitals count, so these two strings are different.",
        },
        {
          id: "d",
          text: "`5 !== 5`",
          explanation: "No. `!==` asks whether the values differ, and they do not.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "one-or-three",
      prompt: "What is the difference between `=` and `===`?",
      options: [
        {
          id: "a",
          text: "`=` puts a value into a variable; `===` asks whether two values are the same",
          explanation: "Right. One stores, the other compares and gives back a boolean.",
        },
        {
          id: "b",
          text: "There is none; they are two spellings of the same thing",
          explanation:
            "No. Mixing them up is a classic bug: `=` changes a variable instead of comparing.",
        },
        {
          id: "c",
          text: "`===` puts a value into a variable; `=` compares",
          explanation: "No. It is the other way round.",
        },
        {
          id: "d",
          text: "`=` compares numbers; `===` compares strings",
          explanation: "No. `===` compares values of any type, and `=` does not compare at all.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "text-digits",
      prompt: 'What does `"10" < "9"` give, and why?',
      options: [
        {
          id: "a",
          text: "`true`, because strings are compared one character at a time",
          explanation:
            "Right. The first characters are `1` and `9`, and `1` comes first, so the comparison stops there.",
        },
        {
          id: "b",
          text: "`false`, because 10 is more than 9",
          explanation:
            "No. That is true for numbers, but these are strings. Convert them with `Number()` to compare amounts.",
        },
        {
          id: "c",
          text: "An error, because strings cannot be compared",
          explanation: "No. `<` and `>` work on strings, character by character.",
        },
        {
          id: "d",
          text: '`true`, because `"10"` is longer',
          explanation: "No. The length plays no part; the characters are compared in order.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "type-of-comparison",
      prompt: "After `const isOpen = 3 > 1;`, what does `typeof isOpen` give?",
      options: [
        {
          id: "a",
          text: '`"boolean"`',
          explanation: "Right. A comparison gives back `true` or `false`, which are booleans.",
        },
        {
          id: "b",
          text: '`"number"`',
          explanation: "No. The sides are numbers, but the answer to the question is a boolean.",
        },
        {
          id: "c",
          text: '`"string"`',
          explanation: "No. The variable holds the answer `true`, not the text of the comparison.",
        },
        {
          id: "d",
          text: '`"undefined"`',
          explanation: "No. The variable was given a value when it was declared.",
        },
      ],
      correct: ["a"],
    },
  ],
});
