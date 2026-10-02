import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "reading-errors",
  track: "first-steps",
  title: "Reading error messages",
  summary:
    "Read an error's name, message and line number, tell syntax errors from runtime errors, fix the three most common errors, and debug wrong output step by step.",
  minutes: 30,
  access: "free",
  concepts: ["errors", "debugging", "syntax", "types"],
  glossary: ["error", "line-number", "syntax-error", "reference-error", "type-error", "debugging"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-anatomy-of-an-error.mdx"),
      example: {
        files: {
          "main.js":
            'const score = 40;\nconsole.log("Game over");\nconsole.log("Final score:", score);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "oven-check",
        type: "predict",
        prompt:
          "This program has a bug. Predict everything the console will show, in order. When an error stops the program, write the error as its own line in the form `Name: message`. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'console.log("Checking the oven");\nconst temperature = 180;\nconsole.log("Oven at", temprature);\nconsole.log("Ready to bake");\n',
        },
        solution: {
          "main.js":
            'console.log("Checking the oven");\nconst temperature = 180;\nconsole.log("Oven at", temprature);\nconsole.log("Ready to bake");\n',
        },
        answer: "Checking the oven\nReferenceError: temprature is not defined",
        wrongAnswer: "Checking the oven\nOven at 180\nReady to bake",
        hints: [
          "Compare the spelling of the variable on line 2 with the name used on line 3.",
          "A runtime error stops the program on its line. Lines above it have already printed; lines below it never run. An unknown name gives a ReferenceError that says the name `is not defined`. See the first section and [reference error](/reference/reference-error).",
          "Checking the oven\nReferenceError: __________ is not defined",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "slices-each",
        type: "fix",
        prompt:
          "This program should share 12 slices between 4 guests and print `Guests: 4` and then `Slices each: 3`. It prints nothing, and the console shows `SyntaxError: missing ) after argument list` on line 4. Read the message, find the bug and fix it.",
        mode: "console",
        starter: {
          "main.js":
            'const guests = 4;\nconst slices = 12;\nconsole.log("Guests:", guests);\nconsole.log("Slices each:" slices / guests);\n',
        },
        solution: {
          "main.js":
            'const guests = 4;\nconst slices = 12;\nconsole.log("Guests:", guests);\nconsole.log("Slices each:", slices / guests);\n',
        },
        wrongExample: {
          "main.js":
            'const guests = 4;\nconst slices = 12;\nconsole.log("Guests:", guests);\nconsole.log("Slices each: slices / guests");\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Guests: 4\nSlices each: 3",
            message:
              "The console should show the number of guests, then the slices each guest gets.",
          },
        ],
        hints: [
          "Line 4 passes two things to console.log. What usually sits between two arguments?",
          "A SyntaxError means the engine could not read the code, so even line 3 did not run. Arguments are separated by commas. See the section on three common errors and [syntax error](/reference/syntax-error).",
          'console.log("Slices each:"_ slices / guests);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "packing-list",
        type: "blanks",
        prompt:
          "Each comment shows the error that the line under it caused before. Fill in each blank to fix that error, so that the program prints `Packing list`, `Tent` and `Items: 2`.",
        mode: "console",
        starter: {
          "main.js":
            '// Was: SyntaxError: Invalid or unexpected token\nconsole.log("Packing list{{quote}});\n// Was: ReferenceError: Console is not defined\n{{name}}.log("Tent");\n// Was: TypeError: Assignment to constant variable.\n{{keyword}} items = 1;\nitems = 2;\nconsole.log("Items:", items);\n',
        },
        solution: {
          "main.js":
            '// Was: SyntaxError: Invalid or unexpected token\nconsole.log("Packing list");\n// Was: ReferenceError: Console is not defined\nconsole.log("Tent");\n// Was: TypeError: Assignment to constant variable.\nlet items = 1;\nitems = 2;\nconsole.log("Items:", items);\n',
        },
        blanks: [
          { id: "quote", answer: '"' },
          { id: "name", answer: "console" },
          { id: "keyword", answer: "let" },
        ],
        wrongExample: {
          "main.js":
            '// Was: SyntaxError: Invalid or unexpected token\nconsole.log("Packing list");\n// Was: ReferenceError: Console is not defined\nconsole.log("Tent");\n// Was: TypeError: Assignment to constant variable.\nconst items = 1;\nitems = 2;\nconsole.log("Items:", items);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Packing list\nTent\nItems: 2",
            message: "The console should show all three lines of the packing list, in order.",
          },
        ],
        hints: [
          "Each message names the problem: a string that never ends, a name JavaScript does not know, and a const that gets a new value.",
          "A string needs a closing quote, names are case-sensitive, and a variable that is reassigned must be declared with `let`. See the section on three common errors and [type error](/reference/type-error).",
          'console.log("Packing list_);\nc______.log("Tent");\nl__ items = 1;',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-three-common-errors.mdx"),
      example: {
        files: {
          "main.js":
            'const city = "Quito";\nconsole.log(city.toUpperCase());\n// Try these one at a time. Run, then read each error:\n// 1. Change city on line 2 to City.\n// 2. Change toUpperCase to toUppercase.\n// 3. Delete the last ) on line 2.\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "welcome-back",
        type: "fix",
        prompt:
          "This program should print `Welcome back, Kai!`. It stops with a `ReferenceError` instead. Read the message, compare it with the code, and fix the bug.",
        mode: "console",
        starter: {
          "main.js":
            'const userName = "Kai";\nconst greeting = `Welcome back, ${username}!`;\nconsole.log(greeting);\n',
        },
        solution: {
          "main.js":
            'const userName = "Kai";\nconst greeting = `Welcome back, ${userName}!`;\nconsole.log(greeting);\n',
        },
        wrongExample: {
          "main.js":
            'const userName = "Kai";\nconst greeting = `Welcome back, ${"username"}!`;\nconsole.log(greeting);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Welcome back, Kai!",
            message: "The console should show the welcome message with the user's name in it.",
          },
        ],
        hints: [
          "The message names the unknown name exactly. Where else does a similar name appear?",
          "Names are case-sensitive, so a name with different capitals is a different name. See the section on three common errors and [reference error](/reference/reference-error).",
          "const greeting = `Welcome back, ${user_ame}!`;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "repair-and-extend",
        type: "code",
        prompt:
          "This weather line stops with an error. Get it running so that it prints `Nairobi: 24 degrees`. Then add a second line that prints the city in capitals, `NAIROBI`, using the `city` variable and a string method. If a new error appears, read it the same way.",
        mode: "console",
        starter: {
          "main.js":
            'const city = "Nairobi";\nconst temperature = 24;\nconsol.log(`${city}: ${temperature} degrees`);\n',
        },
        solution: {
          "main.js":
            'const city = "Nairobi";\nconst temperature = 24;\nconsole.log(`${city}: ${temperature} degrees`);\nconsole.log(city.toUpperCase());\n',
        },
        wrongExample: {
          "main.js":
            'const city = "Nairobi";\nconst temperature = 24;\nconsole.log(`${city}: ${temperature} degrees`);\nconsole.log(city.toUppercase());\n',
        },
        checks: [
          {
            type: "output",
            mode: "contains",
            expected: "Nairobi: 24 degrees",
            message: "The console should show the weather line with the city and the temperature.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Nairobi: 24 degrees\nNAIROBI",
            message: "After the weather line, the console should show the city in capitals.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "toUpperCase" },
            message: "Make the capitals with a string method, so they come from the city variable.",
          },
        ],
        hints: [
          "Start with the first error. Which name does JavaScript not know, and what did you mean to write?",
          "A ReferenceError names the unknown word; a TypeError that says `is not a function` usually means a misspelled method name. The method for capitals is `toUpperCase`, with a capital U and C. See [type error](/reference/type-error).",
          "console.log(`${city}: ${temperature} degrees`);\nconsole.log(city.t__________());",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "perimeter-probe",
        type: "code",
        prompt:
          "A rectangle is 5 by 4, so its perimeter is 18, but this program prints `Perimeter: 108`. There is no error message, so debug it the other way: add a line that prints `typeof width` to see what kind of value it holds. Then fix the bug so that the program prints `Perimeter: 18`.",
        mode: "console",
        starter: {
          "main.js":
            'const width = "5";\nconst height = 4;\nconst perimeter = (width + height) * 2;\nconsole.log("Perimeter:", perimeter);\n',
        },
        solution: {
          "main.js":
            'const width = 5;\nconst height = 4;\nconsole.log(typeof width);\nconst perimeter = (width + height) * 2;\nconsole.log("Perimeter:", perimeter);\n',
        },
        wrongExample: {
          "main.js":
            'const width = "5";\nconst height = 4;\nconsole.log(typeof width);\nconst perimeter = (width + height) * 2;\nconsole.log("Perimeter:", perimeter);\n',
        },
        checks: [
          {
            type: "value",
            name: "perimeter",
            expected: 18,
            message:
              "perimeter should be the perimeter of a 5 by 4 rectangle: width and height added, then doubled.",
          },
          {
            type: "output",
            mode: "contains",
            expected: "Perimeter: 18",
            message: "The console should show the label and the perimeter.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "typeof" },
            message: "Add a line that prints the type of width with typeof.",
          },
        ],
        hints: [
          "108 is 54 times 2. Where could 54 come from?",
          "When one side of `+` is a string, the values are joined, not added. `typeof` shows which value is a string. See the section on three common errors and [debugging](/reference/debugging).",
          "console.log(typeof _____);\n// then: const width = _; (no quotes)",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-the-line-number-means",
      prompt: "What does the line number in an error message tell you?",
      options: [
        {
          id: "a",
          text: "Where the engine noticed the problem, so you check that line and the one before it",
          explanation: "Right. The real mistake is usually on that line or just above it.",
        },
        {
          id: "b",
          text: "How many lines ran successfully",
          explanation: "No. It points at a place in the code, not a count.",
        },
        {
          id: "c",
          text: "How many errors the program has",
          explanation:
            "No. JavaScript stops at the first error, so you only ever see one at a time.",
        },
        {
          id: "d",
          text: "Which line you should delete",
          explanation: "No. Deleting the line hides the problem instead of fixing it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "syntax-error-output",
      prompt:
        "A program has five `console.log` lines, and line 4 has a missing bracket. What appears in the console when you run it?",
      options: [
        {
          id: "a",
          text: "Only the SyntaxError",
          explanation: "Right. A syntax error is found before anything runs, so no line prints.",
        },
        {
          id: "b",
          text: "The first three lines, then the SyntaxError",
          explanation:
            "No. That is how runtime errors behave. Syntax errors stop the program before it starts.",
        },
        {
          id: "c",
          text: "Every line except line 4",
          explanation: "No. The engine never skips a broken line and carries on.",
        },
        {
          id: "d",
          text: "Nothing at all, not even an error",
          explanation: "No. The console always reports the error, with its line number.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "not-defined-kind",
      prompt: "Which kind of error says `totl is not defined`?",
      options: [
        {
          id: "a",
          text: "ReferenceError",
          explanation:
            "Right. The code uses a name JavaScript does not know, probably a typo for total.",
        },
        {
          id: "b",
          text: "SyntaxError",
          explanation: "No. The code can be read; the problem is an unknown name while it runs.",
        },
        {
          id: "c",
          text: "TypeError",
          explanation:
            "No. A TypeError is about using a value the wrong way. Here the name does not exist at all.",
        },
        {
          id: "d",
          text: "It is a warning, not an error",
          explanation: "No. It stops the program at that line.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "not-a-function-cause",
      prompt:
        "A program stops with `TypeError: word.toUppercase is not a function`. What is the most likely cause?",
      options: [
        {
          id: "a",
          text: "The method name is misspelled: it should be toUpperCase",
          explanation: "Right. Method names are case-sensitive, and toUppercase does not exist.",
        },
        {
          id: "b",
          text: "The variable word was never declared",
          explanation: "No. That would be a ReferenceError saying word is not defined.",
        },
        {
          id: "c",
          text: "A closing bracket is missing",
          explanation: "No. That would be a SyntaxError, found before the program runs.",
        },
        {
          id: "d",
          text: "Strings do not have methods",
          explanation: "No. Strings have many methods; this one is just spelled wrong.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "first-step-on-error",
      prompt: "Your program stops with an error. What should you do first?",
      options: [
        {
          id: "a",
          text: "Read the whole message: the name, the description and the line number",
          explanation: "Right. The message usually tells you exactly what to look for and where.",
        },
        {
          id: "b",
          text: "Rewrite the program from the beginning",
          explanation: "No. Most errors are one small mistake. Read the message and fix that.",
        },
        {
          id: "c",
          text: "Delete the line with the error",
          explanation:
            "No. The line was there for a reason; deleting it usually creates a new bug.",
        },
        {
          id: "d",
          text: "Change several things at once and run again",
          explanation: "No. Change one thing at a time so you know what fixed it.",
        },
      ],
      correct: ["a"],
    },
  ],
});
