import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "strings",
  track: "first-steps",
  title: "Strings and template literals",
  summary:
    "Join text with + and template literals, read a string's length and characters, change text with string methods, and write special characters with escape sequences.",
  minutes: 30,
  access: "free",
  concepts: [
    "strings",
    "concatenation",
    "template-literals",
    "string-length",
    "indexes",
    "string-methods",
    "slicing",
  ],
  glossary: [
    "concatenation",
    "template-literal",
    "interpolation",
    "length",
    "property",
    "index",
    "method",
    "string-starts-with",
    "string-ends-with",
    "string-repeat",
    "string-pad-start",
    "escape-sequence",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-joining-strings.mdx"),
      example: {
        files: {
          "main.js":
            'const first = "Mira";\nconst last = "Okafor";\nconsole.log(first + " " + last);\n\nconst points = 7;\nconsole.log(`Hi ${first}, you have ${points} points.`);\nconsole.log(`Next level at ${points + 3} points.`);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "points-message",
        type: "code",
        prompt:
          "Declare a `const` called `message` that uses a template literal to build the sentence `Ravi has 7 points.` from the variables `name` and `points`. Then print `message`.",
        mode: "console",
        starter: {
          "main.js":
            'const name = "Ravi";\nconst points = 7;\n// Build the message with a template literal, then print it.\n',
        },
        solution: {
          "main.js":
            'const name = "Ravi";\nconst points = 7;\n// Build the message with a template literal, then print it.\nconst message = `${name} has ${points} points.`;\nconsole.log(message);\n',
        },
        wrongExample: {
          "main.js":
            'const name = "Ravi";\nconst points = 7;\nconst message = name + "has" + points + "points.";\nconsole.log(message);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Ravi has 7 points.",
            message:
              "The console should show the sentence from the task, spaces and full stop included.",
          },
          {
            type: "noHardcode",
            name: "message",
            mustDeriveFrom: ["name", "points"],
            message: "Build message from name and points, so it changes when they change.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "template" },
            message:
              "Build the message with a template literal: backticks, with ${ } around each value.",
          },
        ],
        hints: [
          "Start with a backtick, write the sentence, and put each variable where its value belongs.",
          "Inside backticks, `${ }` drops in the value of an expression. Everything else is kept exactly, including spaces. See the section on joining strings and [template literal](/reference/template-literal).",
          "const message = `${____} has ${______} points.`;\nconsole.log(_______);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-inside-a-string.mdx"),
      example: {
        files: {
          "main.js":
            'const word = "Lantern";\nconsole.log(word.length);\nconsole.log(word[0], word[1], word[word.length - 1]);\nconsole.log(word.toUpperCase(), word.toLowerCase());\nconsole.log(word.includes("tern"), word.indexOf("t"));\nconsole.log(word.slice(0, 4));\nconsole.log(word.startsWith("Lan"), word.endsWith("tern"));\nconsole.log("ab".repeat(3), "7".padStart(2, "0"));\nconsole.log("  hoist ".trim().toUpperCase());\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "inside-a-word",
        type: "predict",
        prompt:
          "Read the program and type the seven lines it prints, in order. Remember where counting starts. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'const word = "Lantern";\nconsole.log(word.length);\nconsole.log(word[0]);\nconsole.log(word[1]);\nconsole.log(word.slice(0, 4));\nconsole.log(word.toUpperCase());\nconsole.log(word.endsWith("tern"));\nconsole.log("ab".repeat(3));\n',
        },
        solution: {
          "main.js":
            'const word = "Lantern";\nconsole.log(word.length);\nconsole.log(word[0]);\nconsole.log(word[1]);\nconsole.log(word.slice(0, 4));\nconsole.log(word.toUpperCase());\nconsole.log(word.endsWith("tern"));\nconsole.log("ab".repeat(3));\n',
        },
        answer: "7\nL\na\nLant\nLANTERN\ntrue\nababab",
        wrongAnswer: "7\nL\na\nLante\nLANTERN\ntrue\nababab",
        hints: [
          "Count the letters for the length, and count positions from 0 for the indexes. The last two lines ask a yes-or-no question and write a short string several times.",
          "Index 0 is the first character. `slice(start, end)` stops just before `end`. `endsWith` answers `true` or `false`, and `repeat(3)` writes the text three times with nothing between. See [index](/reference/index) and the section on what is inside a string.",
          "_\nL\n_\nL___\nLANTERN\nt___\na_____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tidy-the-order",
        type: "blanks",
        prompt:
          "A customer typed their order with extra spaces. Fill in the three method names so that the program removes the spaces around the dish, shows it in capitals as `Order: TOMATO SOUP`, and prints a line of 18 dashes under it.",
        mode: "console",
        starter: {
          "main.js":
            'const raw = "   tomato soup  ";\nconst tidy = raw.{{first}}().{{second}}();\nconsole.log(`Order: ${tidy}`);\nconsole.log("-".{{line}}(18));\n',
        },
        solution: {
          "main.js":
            'const raw = "   tomato soup  ";\nconst tidy = raw.trim().toUpperCase();\nconsole.log(`Order: ${tidy}`);\nconsole.log("-".repeat(18));\n',
        },
        blanks: [
          { id: "first", answer: "trim" },
          { id: "second", answer: "toUpperCase" },
          { id: "line", answer: "repeat" },
        ],
        wrongExample: {
          "main.js":
            'const raw = "   tomato soup  ";\nconst tidy = raw.trim().toLowerCase();\nconsole.log(`Order: ${tidy}`);\nconsole.log("-".repeat(18));\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Order: TOMATO SOUP\n------------------",
            message:
              "The console should show the dish in capitals with no extra spaces around it, then a line of 18 dashes.",
          },
        ],
        hints: [
          "One method removes spaces at the ends, another changes the letters, and a third writes a short string many times.",
          "`trim()` removes spaces at both ends, `toUpperCase()` turns letters into capitals, and `repeat(count)` writes the text `count` times in a row. Methods can be chained. See [method](/reference/method) and the table of string methods.",
          'const tidy = raw.t___().toU________();\nconsole.log("-".r_____(18));',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-special-characters.mdx"),
      example: {
        files: {
          "main.js":
            'console.log("She said \\"hi\\" and left.");\nconsole.log("Line one\\nLine two");\nconsole.log(\'Single quotes can hold "double" ones.\');\nconsole.log(`Backticks hold "both" kinds of \'quote\'.`);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ready-message",
        type: "fix",
        prompt:
          "This program should print `Soup is ready at 6.` using the two variables, but it prints the dollar signs and curly brackets instead. Find the bug and fix it, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const dish = "Soup";\nconst time = 6;\nconsole.log("${dish} is ready at ${time}.");\n',
        },
        solution: {
          "main.js":
            'const dish = "Soup";\nconst time = 6;\nconsole.log(`${dish} is ready at ${time}.`);\n',
        },
        wrongExample: {
          "main.js":
            "const dish = \"Soup\";\nconst time = 6;\nconsole.log('${dish} is ready at ${time}.');\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Soup is ready at 6.",
            message: "The console should show the dish and the time inside the sentence.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "template" },
            message:
              "Keep the sentence as a template literal, so the values come from dish and time.",
          },
        ],
        hints: [
          "Look at the characters that start and end the text.",
          "`${ }` only works inside a template literal, which starts and ends with backticks. Inside ordinary quotes it is plain text. See the section on special characters and [interpolation](/reference/interpolation).",
          "console.log(_${dish} is ready at ${time}._);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "name-badge",
        type: "code",
        prompt:
          "Make a name badge from `first` and `last`: the first letter of `first` in capitals, a full stop, a space, then all of `last` in capitals. Store it in a `const` called `badge` and print it. For these names the badge reads `M. OKAFOR`. Build it from the variables; do not type the letters yourself.",
        mode: "console",
        starter: {
          "main.js":
            'const first = "mira";\nconst last = "okafor";\n// Build the badge below, then print it.\n',
        },
        solution: {
          "main.js":
            'const first = "mira";\nconst last = "okafor";\n// Build the badge below, then print it.\nconst badge = `${first[0].toUpperCase()}. ${last.toUpperCase()}`;\nconsole.log(badge);\n',
        },
        wrongExample: {
          "main.js":
            'const first = "mira";\nconst last = "okafor";\nconst badge = `${first[1].toUpperCase()}. ${last.toUpperCase()}`;\nconsole.log(badge);\n',
        },
        checks: [
          {
            type: "value",
            name: "badge",
            expected: "M. OKAFOR",
            message:
              "badge should hold the capital initial, a full stop, a space and the last name in capitals.",
          },
          {
            type: "noHardcode",
            name: "badge",
            mustDeriveFrom: ["first", "last"],
            message: "Build badge from first and last, so it changes when the names change.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "M. OKAFOR",
            message: "The console should show the badge.",
          },
        ],
        hints: [
          "You need two pieces: the first character of `first`, and all of `last`. Both go into capitals.",
          "The first character is at index 0. `toUpperCase()` works on any string, including a single character. A template literal joins the pieces with the full stop and space. See [index](/reference/index) and the section on what is inside a string.",
          "const badge = `${first[_].toUpperCase()}. ${____.toUpperCase()}`;\nconsole.log(badge);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "length-of-hello",
      prompt: 'What is `"Hello".length`?',
      options: [
        {
          id: "a",
          text: "`5`",
          explanation: "Right. length counts every character: H, e, l, l, o.",
        },
        {
          id: "b",
          text: "`4`",
          explanation:
            "No. 4 is the index of the last character, because indexes start at 0. The length is one more.",
        },
        {
          id: "c",
          text: "`6`",
          explanation: "No. The quotes are not part of the string, so they are not counted.",
        },
        {
          id: "d",
          text: '`"Hello"`',
          explanation: "No. length gives a number, not the text itself.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "first-index",
      prompt: "At which index is the first character of a string?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation: "Right. JavaScript counts positions from 0.",
        },
        {
          id: "b",
          text: "`1`",
          explanation: "No. Index 1 is the second character.",
        },
        {
          id: "c",
          text: "`-1`",
          explanation: "No. -1 is what indexOf gives back when it does not find anything.",
        },
        {
          id: "d",
          text: "It depends on the length",
          explanation:
            "No. The first character is always at index 0. The last one depends on the length.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "interpolation-result",
      prompt: "With `const n = 3;`, what does ``console.log(`n is ${n + 1}`);`` print?",
      options: [
        {
          id: "a",
          text: "`n is 4`",
          explanation:
            "Right. The expression inside ${ } is worked out first, then put into the text.",
        },
        {
          id: "b",
          text: "`n is ${n + 1}`",
          explanation:
            "No. That would happen with ordinary quotes. Backticks turn on interpolation.",
        },
        {
          id: "c",
          text: "`n is 31`",
          explanation: "No. n + 1 is worked out as a sum first, because both values are numbers.",
        },
        {
          id: "d",
          text: "`n is n + 1`",
          explanation:
            "No. The code inside ${ } runs; only the text around it is printed as written.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "methods-do-not-change",
      prompt:
        'After `const city = "oslo";` and then `city.toUpperCase();`, what does `console.log(city);` print?',
      options: [
        {
          id: "a",
          text: "`oslo`",
          explanation:
            "Right. toUpperCase gives back a new string. The original never changes, and the new one was not stored.",
        },
        {
          id: "b",
          text: "`OSLO`",
          explanation: "No. To see OSLO, print city.toUpperCase() or store it in a new variable.",
        },
        {
          id: "c",
          text: "`Oslo`",
          explanation: "No. Nothing changes only the first letter here.",
        },
        {
          id: "d",
          text: "An error, because city is a const",
          explanation: "No. Calling a method does not reassign the variable, so const is fine.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "template-literal-quotes",
      prompt: "Which characters start and end a template literal?",
      options: [
        {
          id: "a",
          text: "Backticks",
          explanation: "Right. Only backticks turn on interpolation with ${ }.",
        },
        {
          id: "b",
          text: "Double quotes",
          explanation: "No. Double quotes make an ordinary string.",
        },
        {
          id: "c",
          text: "Single quotes",
          explanation: "No. Single quotes make an ordinary string too.",
        },
        {
          id: "d",
          text: "Curly brackets",
          explanation:
            "No. Curly brackets go around each value inside a template literal, after the dollar sign.",
        },
      ],
      correct: ["a"],
    },
  ],
});
