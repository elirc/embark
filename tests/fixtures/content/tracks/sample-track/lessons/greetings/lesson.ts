import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "greetings",
  track: "sample-track",
  title: "Greetings",
  summary: "Print a line with console.log.",
  minutes: 20,
  access: "free",
  concepts: ["console-log"],
  glossary: ["variable"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-intro.mdx"),
      example: { files: { "main.js": 'console.log("Hello");\n' }, mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "say-hello",
        type: "code",
        prompt: "Print `Hello, Ada` to the console.",
        mode: "console",
        starter: { "main.js": "// your code here\n" },
        solution: { "main.js": 'console.log("Hello, Ada");\n' },
        wrongExample: { "main.js": 'console.log("hello ada");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hello, Ada",
            message: 'The console should show exactly "Hello, Ada".',
          },
        ],
        hints: [
          "Which function prints a line?",
          "console.log prints its argument. Strings go in quotes.",
          'console.log("____, Ada");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "predict-sum",
        type: "predict",
        prompt: "What does this print?",
        mode: "console",
        starter: { "main.js": "console.log(2 + 3);\n" },
        solution: { "main.js": "console.log(2 + 3);\n" },
        answer: "5",
        wrongAnswer: "23",
        hints: ["Numbers add.", "2 + 3 is arithmetic, not text.", "It prints a single digit."],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fill-name",
        type: "blanks",
        prompt: "Fill the blank so the program greets Ada.",
        mode: "console",
        starter: { "main.js": 'const name = "{{name}}";\nconsole.log(`Hello, ${name}`);\n' },
        solution: { "main.js": 'const name = "Ada";\nconsole.log(`Hello, ${name}`);\n' },
        blanks: [{ id: "name", answer: "Ada" }],
        checks: [
          {
            type: "value",
            name: "name",
            expected: "Ada",
            message: "name should hold the text Ada.",
          },
        ],
        hints: ["Whose name?", "Strings hold text.", 'const name = "A__";'],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-lines",
        type: "order",
        prompt: "Put the lines in order so the greeting prints.",
        lines: ['const name = "Ada";', "console.log(`Hello, ${name}`);"],
        accepted: [[0, 1]],
        wrongOrder: [1, 0],
        hints: [
          "Declare before use.",
          "A const must exist before it is read.",
          "Declaration first.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pick-function",
        type: "choice",
        prompt: "Pick the answer.",
        question: {
          id: "which-prints",
          prompt: "Which function prints to the console?",
          options: [
            { id: "a", text: "`console.log`", explanation: "Right: it writes a line." },
            { id: "b", text: "`print`", explanation: "Not a built-in function in JavaScript." },
          ],
          correct: ["a"],
        },
        hints: ["It starts with console.", "The console object has methods.", "console.___"],
      },
    },
  ],
  quiz: [
    {
      id: "quiz-1",
      prompt: "What does `console.log` do?",
      options: [
        { id: "a", text: "Prints a line", explanation: "Yes." },
        { id: "b", text: "Saves a file", explanation: "No, it only prints." },
      ],
      correct: ["a"],
    },
  ],
});
