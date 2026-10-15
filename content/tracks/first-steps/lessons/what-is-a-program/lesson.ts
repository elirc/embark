import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "what-is-a-program",
  track: "first-steps",
  title: "What a program is and how JavaScript runs",
  summary:
    "Learn what a program is, how the JavaScript engine in your browser runs it from top to bottom, and why every character of the code matters.",
  minutes: 20,
  access: "free",
  concepts: ["programs", "statement-order", "syntax", "console-log"],
  glossary: [
    "program",
    "javascript",
    "javascript-engine",
    "output",
    "console",
    "console-log",
    "syntax",
    "syntax-error",
    "bug",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-what-a-program-is.mdx"),
      example: {
        files: { "main.js": 'console.log("Hello! This line came from a program.");\n' },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "change-the-message",
        type: "code",
        prompt:
          "The starter program shows `I can read code`. Change it so that the program shows exactly `I can write code`, then run it. Capital letters, spaces and punctuation all count.",
        mode: "console",
        starter: { "main.js": 'console.log("I can read code");\n' },
        solution: { "main.js": 'console.log("I can write code");\n' },
        wrongExample: { "main.js": 'console.log("I can write code.");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "I can write code",
            message: "The console should show the new message exactly as written in the task.",
          },
        ],
        hints: [
          "Only one word between the quotes needs to change.",
          "The text between the quotes is exactly what the console shows, letter for letter. Look back at the first section of this lesson, or at [output](/reference/output).",
          'console.log("I can _____ code");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-top-to-bottom.mdx"),
      example: {
        files: {
          "main.js":
            'console.log("Dig a small hole");\nconsole.log("Drop in a seed");\nconsole.log("Cover it with soil");\nconsole.log("Add water");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "out-of-order-steps",
        type: "predict",
        prompt:
          "The steps in this program are numbered, but the lines are not in number order. Read the program and type what the console will show, one line of output per line. Then run it to check your prediction.",
        mode: "console",
        starter: {
          "main.js":
            'console.log("Step 1: open the box");\nconsole.log("Step 3: switch it on");\nconsole.log("Step 2: plug it in");\n',
        },
        solution: {
          "main.js":
            'console.log("Step 1: open the box");\nconsole.log("Step 3: switch it on");\nconsole.log("Step 2: plug it in");\n',
        },
        answer: "Step 1: open the box\nStep 3: switch it on\nStep 2: plug it in",
        wrongAnswer: "Step 1: open the box\nStep 2: plug it in\nStep 3: switch it on",
        hints: [
          "Does the engine read the step numbers inside the text?",
          "The engine runs lines from top to bottom, exactly as written. The numbers are only text inside the quotes. See the section on running from top to bottom.",
          "Step 1: open the box\nStep _: switch it on\nStep _: plug it in",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ready-set-go",
        type: "code",
        prompt:
          "Write a program that shows three lines, in this order: `Ready`, then `Set`, then `Go!`. Use one `console.log` line for each word.",
        mode: "console",
        starter: { "main.js": "// Write three lines of code below.\n" },
        solution: {
          "main.js":
            '// Write three lines of code below.\nconsole.log("Ready");\nconsole.log("Set");\nconsole.log("Go!");\n',
        },
        wrongExample: { "main.js": 'console.log("Ready Set Go!");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Ready\nSet\nGo!",
            message: "The console should show the three words on three separate lines, in order.",
          },
        ],
        hints: [
          "Each line of output needs its own line of code.",
          "One `console.log` shows one line, and the engine runs the lines from top to bottom. See the section on running from top to bottom and [program](/reference/program).",
          'console.log("_____");\nconsole.log("___");\nconsole.log("___");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-syntax-and-bugs.mdx"),
      example: {
        files: {
          "main.js": 'console.log("First line");\nconsole.log("Second line");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "planting-day",
        type: "fix",
        prompt:
          "This program should show three lines about planting day, but it does not run at all. Find the bug and fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'console.log("Planting day");\nconsole.log("Seeds: 12";\nconsole.log("Rows: 3");\n',
        },
        solution: {
          "main.js":
            'console.log("Planting day");\nconsole.log("Seeds: 12");\nconsole.log("Rows: 3");\n',
        },
        wrongExample: {
          "main.js":
            'console.log("Planting day");\nconsole.log("Seeds: 12;")\nconsole.log("Rows: 3");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Planting day\nSeeds: 12\nRows: 3",
            message: "The console should show all three lines, in order, with nothing extra.",
          },
        ],
        hints: [
          "Not even the first line appears, so the engine found a syntax problem. Compare the three lines with each other.",
          "Every opening bracket `(` needs a closing bracket `)` after the closing quote. See the section on [syntax](/reference/syntax) and bugs.",
          'console.log("Seeds: 12"_;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "code-is-text",
        type: "blanks",
        prompt:
          "Fill in the blanks so that the program shows two lines: `Code is text` and then `The engine runs it`. Watch the capital letters.",
        mode: "console",
        starter: {
          "main.js": 'console.{{method}}("Code is text");\n{{name}}.log("The engine runs it");\n',
        },
        solution: {
          "main.js": 'console.log("Code is text");\nconsole.log("The engine runs it");\n',
        },
        blanks: [
          { id: "method", answer: "log" },
          { id: "name", answer: "console" },
        ],
        wrongExample: {
          "main.js": 'console.log("Code is text");\nConsole.log("The engine runs it");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Code is text\nThe engine runs it",
            message: "The console should show both lines, in order.",
          },
        ],
        hints: [
          "Both lines use the same command to show text. Copy the parts you can see.",
          "The engine knows `console.log` only when it is spelled exactly that way, in small letters. See the section on running from top to bottom and [JavaScript engine](/reference/javascript-engine).",
          'console.l__("Code is text");\nc______.log("The engine runs it");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-is-a-program",
      prompt: "What is a program?",
      options: [
        {
          id: "a",
          text: "A list of instructions that a computer follows",
          explanation:
            "Right. The instructions are written as code, and the computer carries them out in order.",
        },
        {
          id: "b",
          text: "Any picture shown on a screen",
          explanation:
            "No. A program can draw a picture, but the program is the instructions, not the picture.",
        },
        {
          id: "c",
          text: "The panel under the editor",
          explanation: "No. That panel is the console, where a program's output appears.",
        },
        {
          id: "d",
          text: "A file that stores photos",
          explanation: "No. A program is a set of instructions, not stored pictures or data.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-the-engine-does",
      prompt: "What does the JavaScript engine do?",
      options: [
        {
          id: "a",
          text: "It reads your code and carries out each instruction",
          explanation: "Right. Carrying out code is called running it, and the engine does that.",
        },
        {
          id: "b",
          text: "It corrects spelling mistakes in your code",
          explanation: "No. The engine never changes your code. It reports a mistake and stops.",
        },
        {
          id: "c",
          text: "It guesses what you meant when the code is unclear",
          explanation: "No. The engine cannot guess. It does exactly what the code says.",
        },
        {
          id: "d",
          text: "It sends your code to another computer to run",
          explanation: "No. In Hoist your code runs in the engine inside your own browser.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "numbers-in-text",
      prompt:
        'A program has two lines. The first is `console.log("2");` and the second is `console.log("1");`. What does the console show?',
      options: [
        {
          id: "a",
          text: "`2`, then `1`",
          explanation: "Right. The lines run from top to bottom, whatever the text says.",
        },
        {
          id: "b",
          text: "`1`, then `2`",
          explanation: "No. The engine does not sort the output. It runs the first line first.",
        },
        {
          id: "c",
          text: "Only `1`",
          explanation: "No. Both lines run, so both lines appear.",
        },
        {
          id: "d",
          text: "An error, because numbers cannot go in quotes",
          explanation: "No. Anything can go between quotes. It is shown as text.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "capital-letters",
      prompt: 'Why does `Console.log("Hi");` not work?',
      options: [
        {
          id: "a",
          text: "Names must match exactly, including capital letters",
          explanation:
            "Right. `console` and `Console` are different names, and the engine only knows the first.",
        },
        {
          id: "b",
          text: "The text needs single quotes",
          explanation: "No. Double quotes are fine. The problem is the capital C.",
        },
        {
          id: "c",
          text: "The text is too short",
          explanation: "No. Text of any length can be shown, even one letter.",
        },
        {
          id: "d",
          text: "The line needs to be the first line of the program",
          explanation: "No. The position is not the problem. The name is.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "syntax-error-stops-everything",
      prompt: "Line 5 of a 10-line program is missing a closing bracket. Which lines run?",
      options: [
        {
          id: "a",
          text: "None of them",
          explanation:
            "Right. The engine checks the syntax of the whole program first, and a syntax error stops everything.",
        },
        {
          id: "b",
          text: "Lines 1 to 4",
          explanation:
            "No. A syntax error is found before any line runs, so nothing above it runs either.",
        },
        {
          id: "c",
          text: "Every line except line 5",
          explanation:
            "No. The engine does not skip the broken line. It stops before running anything.",
        },
        {
          id: "d",
          text: "All 10 lines",
          explanation: "No. The engine cannot run code that breaks the syntax rules.",
        },
      ],
      correct: ["a"],
    },
  ],
});
