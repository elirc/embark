import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "values-and-types",
  track: "first-steps",
  title: "Values and types",
  summary:
    "Meet numbers, strings, booleans, undefined and null, ask for a value's type with typeof, and see why a number in quotes behaves like text.",
  minutes: 25,
  access: "free",
  concepts: ["values", "types", "numbers", "strings", "booleans", "typeof"],
  glossary: ["value", "type", "number", "string", "boolean", "undefined", "null", "typeof"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-values.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(42);\nconsole.log(3.75);\nconsole.log(-8);\nconsole.log("Lantern");\nconsole.log("7 moons and 2 suns");\nconsole.log("");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "one-of-each",
        type: "code",
        prompt:
          "Write a program that prints three values, one per line: the string `Lantern`, the number `5` and the boolean `true`. Only the string goes in quotes.",
        mode: "console",
        starter: { "main.js": "// Print a string, a number and a boolean, in that order.\n" },
        solution: {
          "main.js":
            '// Print a string, a number and a boolean, in that order.\nconsole.log("Lantern");\nconsole.log(5);\nconsole.log(true);\n',
        },
        wrongExample: {
          "main.js": 'console.log("Lantern");\nconsole.log("5");\nconsole.log("true");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Lantern\n5\ntrue",
            message: "The console should show Lantern, 5 and true on three lines, in that order.",
          },
          {
            type: "custom",
            name: "logsTypes",
            args: [["string", "number", "boolean"]],
            message: "Print 5 as a number and true as a boolean, which means without quotes.",
          },
        ],
        hints: [
          "You need three lines of code, one for each value.",
          "Quotes make a string. Numbers and the booleans `true` and `false` are written without quotes. See [number](/reference/number) and [boolean](/reference/boolean).",
          'console.log("_______");\nconsole.log(_);\nconsole.log(____);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-booleans-and-empty-values.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(typeof 42);\nconsole.log(typeof "42");\nconsole.log(typeof true);\nconsole.log(typeof undefined);\nconsole.log(typeof null);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "predict-the-types",
        type: "predict",
        prompt:
          "Read the program and type the five lines it prints, in order. Look closely at the quotes. Then run it to check your prediction.",
        mode: "console",
        starter: {
          "main.js":
            'console.log(typeof 7);\nconsole.log(typeof "7");\nconsole.log(typeof false);\nconsole.log(typeof "false");\nconsole.log(typeof "");\n',
        },
        solution: {
          "main.js":
            'console.log(typeof 7);\nconsole.log(typeof "7");\nconsole.log(typeof false);\nconsole.log(typeof "false");\nconsole.log(typeof "");\n',
        },
        answer: "number\nstring\nboolean\nstring\nstring",
        wrongAnswer: "number\nnumber\nboolean\nboolean\nstring",
        hints: [
          "Ignore what the characters say. Look at whether each value has quotes around it.",
          "Anything between quotes is a string, even if it looks like a number or a boolean. `typeof` gives back the name of the type. See [typeof](/reference/typeof).",
          "number\n______\nboolean\n______\n______",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "match-the-type",
        type: "blanks",
        prompt:
          "Fill each blank with a value of the type named in its comment, so that the program prints `boolean`, `string`, `number` and `undefined`, one per line. Any value of the right type works.",
        mode: "console",
        starter: {
          "main.js":
            'console.log(typeof {{a}}); // a boolean\nconsole.log(typeof {{b}}); // a string\nconsole.log(typeof {{c}}); // a number\nconsole.log(typeof {{d}}); // the "not given yet" value\n',
        },
        solution: {
          "main.js":
            'console.log(typeof false); // a boolean\nconsole.log(typeof "Hoist"); // a string\nconsole.log(typeof 3.5); // a number\nconsole.log(typeof undefined); // the "not given yet" value\n',
        },
        blanks: [
          { id: "a", answer: "false", accept: ["true"] },
          { id: "b", answer: '"Hoist"', accept: ['"hi"', '""'] },
          { id: "c", answer: "3.5", accept: ["0", "-1"] },
          { id: "d", answer: "undefined" },
        ],
        wrongExample: {
          "main.js":
            'console.log(typeof "true"); // a boolean\nconsole.log(typeof "Hoist"); // a string\nconsole.log(typeof 3.5); // a number\nconsole.log(typeof undefined); // the "not given yet" value\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "boolean\nstring\nnumber\nundefined",
            message: "Each line should print the type named in its comment, in order.",
          },
        ],
        hints: [
          "Decide for each blank whether it needs quotes or not.",
          "Only strings go in quotes. Booleans are `true` or `false`, numbers are plain digits, and the value meaning 'not given yet' has its own name. See the section on booleans and empty values, and [undefined](/reference/undefined).",
          'console.log(typeof f____);\nconsole.log(typeof "_____");\nconsole.log(typeof _._);\nconsole.log(typeof u________);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-types-change-results.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(10 + 5);\nconsole.log("10" + "5");\nconsole.log("10" + 5);\nconsole.log(typeof "10", typeof 5);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fix-the-total",
        type: "fix",
        prompt:
          "This program should print the points from two rounds and then their total, `15`. It runs, but the total line shows `105`. Find the bug and fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            '// Points scored in two rounds\nconsole.log("Round 1:", 10);\nconsole.log("Round 2:", 5);\nconsole.log("Total:", "10" + 5);\n',
        },
        solution: {
          "main.js":
            '// Points scored in two rounds\nconsole.log("Round 1:", 10);\nconsole.log("Round 2:", 5);\nconsole.log("Total:", 10 + 5);\n',
        },
        wrongExample: {
          "main.js":
            '// Points scored in two rounds\nconsole.log("Round 1:", 10);\nconsole.log("Round 2:", 5);\nconsole.log("Total:", "10 + 5");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Round 1: 10\nRound 2: 5\nTotal: 15",
            message: "The last line should show the sum of the two rounds after the label.",
          },
        ],
        hints: [
          "105 looks like 10 and 5 glued together. Which value is not a number?",
          "When `+` has a string on either side, it joins text instead of adding. Numbers are written without quotes. See the section on how types change results, and [string](/reference/string).",
          'console.log("Total:", __ + 5);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "type-report",
        type: "code",
        prompt:
          'Use `typeof` to print the type of each of these three values, one per line, in this order: `-3.5`, `"-3.5"` and `null`. Let JavaScript work out each type; do not type the type names yourself.',
        mode: "console",
        starter: { "main.js": '// Print the type of -3.5, then "-3.5", then null.\n' },
        solution: {
          "main.js":
            '// Print the type of -3.5, then "-3.5", then null.\nconsole.log(typeof -3.5);\nconsole.log(typeof "-3.5");\nconsole.log(typeof null);\n',
        },
        wrongExample: {
          "main.js": 'console.log(typeof -3.5, typeof "-3.5", typeof null);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "number\nstring\nobject",
            message: "The console should show the type of each value on its own line, in order.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "typeof" },
            message: "Use typeof to work out each type instead of typing the type names.",
          },
        ],
        hints: [
          "Three values, three lines, each with `typeof` in front of the value.",
          "`typeof` goes before the value inside the brackets of `console.log`. Remember the surprise answer for `null` from the section on booleans and empty values, or see [null](/reference/null).",
          'console.log(typeof ____);\nconsole.log(typeof "____");\nconsole.log(typeof ____);',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "type-of-quoted-number",
      prompt: 'What is the type of `"42"`?',
      options: [
        {
          id: "a",
          text: "string",
          explanation: "Right. The quotes make it text, even though the characters are digits.",
        },
        {
          id: "b",
          text: "number",
          explanation: "No. `42` without quotes is a number, but the quotes make this a string.",
        },
        {
          id: "c",
          text: "boolean",
          explanation: "No. The only booleans are `true` and `false`.",
        },
        {
          id: "d",
          text: "undefined",
          explanation: "No. It has a value: the text 42.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-is-boolean",
      prompt: "Which of these values is a boolean?",
      options: [
        {
          id: "a",
          text: "`false`",
          explanation: "Right. `true` and `false` without quotes are the two booleans.",
        },
        {
          id: "b",
          text: '`"false"`',
          explanation: "No. With quotes it is a five-letter string.",
        },
        {
          id: "c",
          text: "`0`",
          explanation: "No. `0` is a number.",
        },
        {
          id: "d",
          text: '`"yes"`',
          explanation: "No. It is a string. JavaScript does not treat yes as a boolean.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "undefined-or-null",
      prompt: "What is the difference between `undefined` and `null`?",
      options: [
        {
          id: "a",
          text: "`undefined` means no value has been given yet; `null` means empty on purpose",
          explanation:
            "Right. JavaScript uses undefined for missing values, and programmers write null to mean 'deliberately nothing'.",
        },
        {
          id: "b",
          text: "There is no difference",
          explanation:
            "No. Both mean 'no value', but they are separate values with separate types.",
        },
        {
          id: "c",
          text: "`undefined` is an error message",
          explanation: "No. It is an ordinary value. Printing it just shows the word undefined.",
        },
        {
          id: "d",
          text: "`null` is another way to write the number 0",
          explanation: "No. 0 is a number. null means there is no value at all.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "string-plus-number",
      prompt: 'What does `console.log("3" + 4);` print?',
      options: [
        {
          id: "a",
          text: "`7`",
          explanation: "Not here. One side is a string, so `+` joins instead of adding.",
        },
        {
          id: "b",
          text: "`34`",
          explanation: 'Right. JavaScript turns 4 into text and joins it to "3".',
        },
        {
          id: "c",
          text: "An error",
          explanation: "No. JavaScript does not stop. It joins the two values as text.",
        },
        {
          id: "d",
          text: '`"3" + 4`',
          explanation: 'No. The code outside the quotes runs; only "3" is text.',
        },
      ],
      correct: ["b"],
    },
    {
      id: "what-typeof-gives",
      prompt: "What does `typeof 10` give back?",
      options: [
        {
          id: "a",
          text: 'The string `"number"`',
          explanation: "Right. typeof always gives back the name of the type, as a string.",
        },
        {
          id: "b",
          text: "The number `10`",
          explanation: "No. typeof describes the value; it does not give the value back.",
        },
        {
          id: "c",
          text: "`true`",
          explanation: "No. typeof does not answer yes or no. It names the type.",
        },
        {
          id: "d",
          text: "Nothing, it prints the type straight to the console",
          explanation:
            "No. typeof prints nothing by itself. Put it inside console.log to see the result.",
        },
      ],
      correct: ["a"],
    },
  ],
});
