import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "printing",
  track: "first-steps",
  title: "Printing with console.log",
  summary:
    "Show text and numbers in the console, print several values at once, and control the order of your output.",
  minutes: 25,
  access: "free",
  concepts: ["console-log", "strings", "numbers", "statements", "comments"],
  glossary: [
    "console",
    "console-log",
    "function",
    "argument",
    "string",
    "string-literal",
    "statement",
    "comment",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-the-console.mdx"),
      example: {
        files: { "main.js": 'console.log("Hello from JavaScript!");\n' },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-message",
        type: "code",
        prompt:
          "Write a program that prints exactly `Ready for launch` in the console. Start with a capital R, and do not add a dot at the end.",
        mode: "console",
        starter: { "main.js": "// Print the message on the next line.\n" },
        solution: {
          "main.js": '// Print the message on the next line.\nconsole.log("Ready for launch");\n',
        },
        wrongExample: { "main.js": 'console.log("ready for launch");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Ready for launch",
            message: "The console should show the launch message exactly as written.",
          },
        ],
        hints: [
          "Which function writes a line to the console?",
          "console.log prints its argument. Text goes inside quotes, and capital letters count. Look back at the first section of this lesson.",
          'console.log("_____ for ______");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-text-and-numbers.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(7);\nconsole.log(4 + 5);\nconsole.log("4 + 5");\nconsole.log("Moons of Jupiter:", 95);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "moons-of-mars",
        type: "blanks",
        prompt:
          "Fill in the blanks so the program prints `Moons of Mars: 2`. The first blank is the console function that prints a line. The second blank is the number of moons. Write it as a number, without quotes.",
        mode: "console",
        starter: { "main.js": 'console.{{method}}("Moons of Mars:", {{moons}});\n' },
        solution: { "main.js": 'console.log("Moons of Mars:", 2);\n' },
        blanks: [
          { id: "method", answer: "log" },
          { id: "moons", answer: "2" },
        ],
        wrongExample: { "main.js": 'console.log("Moons of Mars:", "2");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Moons of Mars: 2",
            message: "The console should show the label followed by the number of moons.",
          },
          {
            type: "custom",
            name: "logsTypes",
            args: [["string", "number"]],
            message: "Pass the moons as a number, without quotes, after the label text.",
          },
        ],
        hints: [
          "You have used one console function so far. Which one?",
          "console.log prints all of its arguments with a space between them. A number is written without quotes; see the section on text and numbers.",
          'console.l__("Moons of Mars:", _);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "quotes-or-not",
        type: "predict",
        prompt:
          "Read the program and decide what it prints. Type each line the console will show, in order. Then run the code to check your prediction.",
        mode: "console",
        starter: {
          "main.js":
            'console.log("10 + 5");\nconsole.log(10 + 5);\nconsole.log("Total:", 10 + 5);\n',
        },
        solution: {
          "main.js":
            'console.log("10 + 5");\nconsole.log(10 + 5);\nconsole.log("Total:", 10 + 5);\n',
        },
        answer: "10 + 5\n15\nTotal: 15",
        wrongAnswer: "15\n15\nTotal: 15",
        hints: [
          "Look closely at which lines use quotes.",
          "Quotes make a string, which prints exactly as written. Without quotes, JavaScript works out the sum first.",
          "The first line prints the text as written; the other two print a number: __ + _, __, Total: __",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-order-and-comments.mdx"),
      example: {
        files: {
          "main.js":
            '// Morning routine, in order\nconsole.log("Wake up");\n// console.log("Check the news");\nconsole.log("Get up");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fix-the-countdown",
        type: "fix",
        prompt:
          "This countdown should print `3`, `2`, `1` and then `Lift off!`, each on its own line. Instead it does not run at all. Find the bug and fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            '// A countdown, one line at a time.\nconsole.log("3");\nconsole.log("2");\nconsole.log("1");\nconsole.log("Lift off!);\n',
        },
        solution: {
          "main.js":
            '// A countdown, one line at a time.\nconsole.log("3");\nconsole.log("2");\nconsole.log("1");\nconsole.log("Lift off!");\n',
        },
        wrongExample: {
          "main.js":
            '// A countdown, one line at a time.\nconsole.log("3");\nconsole.log("2");\nconsole.log("1");\nconsole.log("Lift off!);");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3\n2\n1\nLift off!",
            message:
              "The countdown should print 3, 2 and 1, then the lift-off line, each on its own line.",
          },
        ],
        hints: [
          "Read the error message, then look at the last line.",
          "Every string needs a quote at the start and a matching quote at the end, before the closing bracket.",
          'console.log("Lift off!_);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "star-log",
        type: "code",
        prompt:
          'Write a program that prints this star log, one line at a time and in this order:\n\n```\nStar log\nStars counted: 42\nEnd of log\n```\n\nPrint the middle line with two arguments: the text `"Stars counted:"` and the number `42`.',
        mode: "console",
        starter: { "main.js": "// Print the star log here, one statement per line.\n" },
        solution: {
          "main.js":
            '// Print the star log here, one statement per line.\nconsole.log("Star log");\nconsole.log("Stars counted:", 42);\nconsole.log("End of log");\n',
        },
        wrongExample: {
          "main.js":
            'console.log("Star log");\nconsole.log("End of log");\nconsole.log("Stars counted:", 42);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Star log\nStars counted: 42\nEnd of log",
            message: "The console should show the three lines of the star log, in order.",
          },
          {
            type: "custom",
            name: "logsTypes",
            args: [["number"]],
            message: "Pass 42 as its own number argument, not inside the text.",
          },
        ],
        hints: [
          "You need three statements, one for each line of the log.",
          "Statements run from top to bottom, so write them in the order the lines should appear. Separate two arguments with a comma.",
          'console.log("Star log");\nconsole.log("Stars counted:", __);\nconsole.log("___ __ ___");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-console-log-does",
      prompt: 'What does `console.log("Hi");` do?',
      options: [
        {
          id: "a",
          text: "Prints `Hi` in the console",
          explanation: "Right. It writes one line with the text Hi.",
        },
        {
          id: "b",
          text: "Saves `Hi` in a file",
          explanation: "No. console.log only shows text; it does not save anything.",
        },
        {
          id: "c",
          text: "Shows `Hi` in a pop-up box",
          explanation: "No. Pop-up boxes are a different feature, and Hoist switches them off.",
        },
        {
          id: "d",
          text: 'Prints `"Hi"` with the quotes',
          explanation:
            "No. The quotes only mark where the text starts and ends; they are not printed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "quotes-change-meaning",
      prompt: 'What does `console.log("2 + 3");` print?',
      options: [
        {
          id: "a",
          text: "`5`",
          explanation:
            "Not this time. The quotes make it a string, so JavaScript does not add anything.",
        },
        { id: "b", text: "`2 + 3`", explanation: "Right. A string prints exactly as written." },
        {
          id: "c",
          text: '`"2 + 3"`',
          explanation: "Close, but the quotes themselves are not printed.",
        },
        {
          id: "d",
          text: "Nothing, it is an error",
          explanation: "No. It is a valid string inside console.log.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "several-arguments",
      prompt: 'What does `console.log("Score:", 10);` print?',
      options: [
        {
          id: "a",
          text: "`Score:10`",
          explanation: "Almost. console.log puts a space between its arguments.",
        },
        {
          id: "b",
          text: "`Score: 10`",
          explanation: "Right. Two arguments, printed with one space between them.",
        },
        {
          id: "c",
          text: '`"Score:", 10`',
          explanation: "No. The quotes and the comma are part of the code, not the output.",
        },
        {
          id: "d",
          text: '`Score: "10"`',
          explanation: "No. 10 is a number, and numbers print without quotes.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "statement-order",
      prompt: "In which order do the statements in a program run?",
      options: [
        {
          id: "a",
          text: "From top to bottom, one after another",
          explanation: "Right. Each statement finishes before the next one starts.",
        },
        {
          id: "b",
          text: "From bottom to top",
          explanation: "No. JavaScript starts at the first line.",
        },
        {
          id: "c",
          text: "All at the same time",
          explanation: "No. They run one at a time, in the order you wrote them.",
        },
        {
          id: "d",
          text: "Shortest statement first",
          explanation: "No. Length does not matter; position does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "comment-meaning",
      prompt: "What happens to everything after `//` on a line?",
      options: [
        {
          id: "a",
          text: "JavaScript skips it, because it is a comment",
          explanation: "Right. Comments are notes for people.",
        },
        {
          id: "b",
          text: "It is printed in the console",
          explanation: "No. Only console.log prints; comments are never printed.",
        },
        { id: "c", text: "It runs twice", explanation: "No. A comment does not run at all." },
        {
          id: "d",
          text: "It causes an error",
          explanation: "No. Comments are allowed anywhere a line can end.",
        },
      ],
      correct: ["a"],
    },
  ],
});
