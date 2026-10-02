import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "truthy-and-falsy",
  track: "decisions-and-loops",
  title: "Truthy and falsy",
  summary:
    "Learn the six falsy values, use any value as a condition, give default values with ||, and spot the bugs that come from treating 0 or empty text as missing.",
  minutes: 25,
  access: "pro",
  concepts: ["truthy-and-falsy", "conditionals", "logical-operators", "type-conversion"],
  glossary: ["truthy", "falsy", "type-conversion", "short-circuit-evaluation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-any-value-as-a-condition.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(Boolean(0));\nconsole.log(Boolean("0"));\nconsole.log(Boolean(" "));\nconsole.log(Boolean(-5));\nconsole.log(Boolean(NaN));\n\nconst nickname = "";\nif (nickname) {\n  console.log(`Hi, ${nickname}!`);\n} else {\n  console.log("Hi there!");\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-is-empty",
        type: "choice",
        prompt:
          "Choose the value that sends this program down its `else` branch. Then read the explanation for every option.",
        question: {
          id: "which-is-empty",
          prompt:
            'A program runs `if (code) { console.log("Code accepted"); } else { console.log("Please type a code"); }`. Which value of `code` makes it print `Please type a code`?',
          options: [
            {
              id: "a",
              text: '`"0"`',
              explanation:
                'No. `"0"` is a string with one character in it, so it is truthy. Only the number `0` is falsy.',
            },
            {
              id: "b",
              text: '`""`',
              explanation:
                "Right. The empty string is one of the six falsy values, so the else branch runs.",
            },
            {
              id: "c",
              text: '`" "`',
              explanation:
                "No. A space is a character, so this string is truthy. Call `trim()` first when spaces should not count.",
            },
            {
              id: "d",
              text: '`"false"`',
              explanation:
                "No. This is a five-letter string, not the boolean `false`, so it is truthy.",
            },
          ],
          correct: ["b"],
        },
        hints: [
          "Which of these strings has no characters at all between its quotes?",
          "The only falsy string is the empty one. Any character, even a space or a zero, makes a string truthy. See the section on any value as a condition and [falsy](/reference/falsy).",
          "Look for the option with nothing at all between its two quote marks.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "empty-comment",
        type: "code",
        prompt:
          "A review form has an optional comment. Below the comment line, add an if statement that puts `comment` into `shown` only when `comment` is truthy. Use the value itself as the condition. With an empty comment, the console shows `Comment: (none)`.",
        mode: "console",
        starter: {
          "main.js":
            'const comment = "";\nlet shown = "(none)";\n// Use comment only when it has some text.\n\nconsole.log(`Comment: ${shown}`);\n',
        },
        solution: {
          "main.js":
            'const comment = "";\nlet shown = "(none)";\n// Use comment only when it has some text.\nif (comment) {\n  shown = comment;\n}\nconsole.log(`Comment: ${shown}`);\n',
        },
        wrongExample: {
          "main.js":
            'const comment = "";\nlet shown = "(none)";\nif (comment !== null) {\n  shown = comment;\n}\nconsole.log(`Comment: ${shown}`);\n',
        },
        checks: [
          {
            type: "value",
            name: "shown",
            expected: "(none)",
            message: "With an empty comment, shown should keep its starting text.",
          },
          {
            type: "noHardcode",
            name: "shown",
            mustDeriveFrom: ["comment"],
            message: "When comment has some text in it, shown should become that text.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Comment: (none)",
            message: "The console should show the label and then the value of shown.",
          },
        ],
        hints: [
          "An empty string is falsy. What happens if you put `comment` straight into the round brackets of the if?",
          "`if (value)` runs its block when the value is truthy, and the empty string is one of the six falsy values. See the section on any value as a condition and [truthy](/reference/truthy).",
          "if (_______) {\n  shown = _______;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-defaults-and-traps.mdx"),
      example: {
        files: {
          "main.js":
            'console.log("Mira" || "Guest");\nconsole.log("" || "Guest");\nconsole.log(0 && "yes");\nconsole.log(7 && "yes");\n\nconst savedVolume = 0;\nconst volume = savedVolume || 7;\nconsole.log(volume);\n\nlet level = savedVolume;\nif (savedVolume === undefined) {\n  level = 7;\n}\nconsole.log(level);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "what-or-gives",
        type: "predict",
        prompt:
          "Read the program and type the five lines it prints, in order. Each line prints one side of `||` or `&&`. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'console.log("" || "Guest");\nconsole.log("Mira" || "Guest");\nconsole.log(0 || 10);\nconsole.log(5 && "yes");\nconsole.log(null && "yes");\n',
        },
        solution: {
          "main.js":
            'console.log("" || "Guest");\nconsole.log("Mira" || "Guest");\nconsole.log(0 || 10);\nconsole.log(5 && "yes");\nconsole.log(null && "yes");\n',
        },
        answer: "Guest\nMira\n10\nyes\nnull",
        wrongAnswer: "Guest\nMira\n10\ntrue\nfalse",
        hints: [
          "For each line, decide whether the left side is truthy or falsy.",
          "`||` gives its left side when that side is truthy, and otherwise its right side. `&&` gives its left side when that side is falsy, and otherwise its right side. See the section on defaults and traps and [short-circuit evaluation](/reference/short-circuit-evaluation).",
          "Guest\n____\n10\n___\n____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "display-name",
        type: "code",
        prompt:
          'Players may leave their name empty. Declare a `const` called `displayName` that holds `typedName` when it has text in it, and `"Player 1"` when it is empty. Use `||` to do it in one line. Then print the welcome, so the console shows `Welcome, Player 1`.',
        mode: "console",
        starter: {
          "main.js":
            'const typedName = "";\n// Declare displayName below, then print the welcome.\n',
        },
        solution: {
          "main.js":
            'const typedName = "";\n// Declare displayName below, then print the welcome.\nconst displayName = typedName || "Player 1";\nconsole.log(`Welcome, ${displayName}`);\n',
        },
        wrongExample: {
          "main.js":
            'const typedName = "";\nconst displayName = typedName && "Player 1";\nconsole.log(`Welcome, ${displayName}`);\n',
        },
        checks: [
          {
            type: "value",
            name: "displayName",
            expected: "Player 1",
            message: "With an empty name, displayName should be the default name.",
          },
          {
            type: "noHardcode",
            name: "displayName",
            mustDeriveFrom: ["typedName"],
            message: "When typedName has text in it, displayName should be that text.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Welcome, Player 1",
            message: "The console should show the welcome with the display name.",
          },
        ],
        hints: [
          "Which operator gives back its left side when that side is truthy, and its right side otherwise?",
          "`a || b` is a quick default: it keeps `a` unless `a` is falsy. See the section on defaults and traps and [falsy](/reference/falsy).",
          'const displayName = _________ || "________";\nconsole.log(`Welcome, ${displayName}`);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "zero-score",
        type: "fix",
        prompt:
          "A game shows the last score, or `No game played yet` when there is none, which is when `score` is `undefined`. The player has just finished a game with 0 points, but the program says no game was played. Fix the condition so the console shows `Last score: 0`, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const score = 0;\nlet message = "No game played yet";\nif (score) {\n  message = `Last score: ${score}`;\n}\nconsole.log(message);\n',
        },
        solution: {
          "main.js":
            'const score = 0;\nlet message = "No game played yet";\nif (score !== undefined) {\n  message = `Last score: ${score}`;\n}\nconsole.log(message);\n',
        },
        checks: [
          {
            type: "value",
            name: "message",
            expected: "Last score: 0",
            message: "With a score of 0, message should show the score.",
          },
          {
            type: "noHardcode",
            name: "message",
            mustDeriveFrom: ["score"],
            message: "message should show whatever score was saved.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Last score: 0",
            message: "The console should show the message.",
          },
        ],
        hints: [
          'Is `0` truthy or falsy? Which value really means "no game played"?',
          "`0` is falsy, so `if (score)` treats a real score of zero as missing. Compare with the exact value that means missing instead. See the section on defaults and traps and [falsy](/reference/falsy).",
          "if (score ___ _________) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "search-box",
        type: "blanks",
        prompt:
          "A search box should ignore text that is only spaces. Fill in the condition so that the program asks for something to search when `cleaned` is empty. Use `!` and the falsy rule.",
        mode: "console",
        starter: {
          "main.js":
            'const searchText = "   ";\nconst cleaned = searchText.trim();\nlet message = `Searching for ${cleaned}`;\nif ({{test}}) {\n  message = "Type something to search.";\n}\nconsole.log(message);\n',
        },
        solution: {
          "main.js":
            'const searchText = "   ";\nconst cleaned = searchText.trim();\nlet message = `Searching for ${cleaned}`;\nif (!cleaned) {\n  message = "Type something to search.";\n}\nconsole.log(message);\n',
        },
        blanks: [
          { id: "test", answer: "!cleaned", accept: ['cleaned === ""', "cleaned.length === 0"] },
        ],
        wrongExample: {
          "main.js":
            'const searchText = "   ";\nconst cleaned = searchText.trim();\nlet message = `Searching for ${cleaned}`;\nif (!searchText) {\n  message = "Type something to search.";\n}\nconsole.log(message);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Type something to search.",
            message: "With only spaces typed, the program should ask for something to search.",
          },
          {
            type: "noHardcode",
            name: "message",
            mustDeriveFrom: ["searchText"],
            message: "When real text is typed, message should show it.",
          },
        ],
        hints: [
          "Test the trimmed text, not the raw text.",
          "`!value` is `true` for falsy values, and the empty string is falsy. A string of spaces stays truthy until `trim()` removes them. See the section on any value as a condition and [falsy](/reference/falsy).",
          "if (_cleaned) {",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "which-falsy",
      prompt: "Which of these values is falsy?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation: "Right. The number zero is one of the six falsy values.",
        },
        {
          id: "b",
          text: '`"0"`',
          explanation: "No. It is a string with a character in it, so it is truthy.",
        },
        {
          id: "c",
          text: "`-1`",
          explanation: "No. Every number except zero (and NaN) is truthy, negative ones too.",
        },
        {
          id: "d",
          text: '`"false"`',
          explanation: "No. It is a five-letter string, not the boolean, so it is truthy.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-truthy",
      prompt: "Which of these values is truthy?",
      options: [
        {
          id: "a",
          text: '`" "` (a single space)',
          explanation: "Right. A space is a character, so the string is not empty.",
        },
        {
          id: "b",
          text: '`""`',
          explanation: "No. The empty string is falsy.",
        },
        {
          id: "c",
          text: "`NaN`",
          explanation: "No. NaN is one of the six falsy values.",
        },
        {
          id: "d",
          text: "`null`",
          explanation: "No. null is falsy, and so is undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "or-default",
      prompt: 'What does `"" || "Guest"` give?',
      options: [
        {
          id: "a",
          text: '`"Guest"`',
          explanation: "Right. The left side is falsy, so `||` gives back its right side.",
        },
        {
          id: "b",
          text: '`""`',
          explanation: "No. `||` only keeps its left side when that side is truthy.",
        },
        {
          id: "c",
          text: "`true`",
          explanation: "No. `||` gives back one of its sides, not a converted boolean.",
        },
        {
          id: "d",
          text: "`false`",
          explanation: "No. The right side is truthy text, and that is what comes back.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "zero-trap",
      prompt: "Why can `const lives = savedLives || 3;` go wrong?",
      options: [
        {
          id: "a",
          text: "When `savedLives` is `0`, a real value, it is replaced by 3",
          explanation:
            "Right. `||` falls back on every falsy value. Compare with `undefined` when 0 is a real answer.",
        },
        {
          id: "b",
          text: "`||` cannot be used with numbers",
          explanation: "No. It works with any values, which is exactly why 0 gets replaced.",
        },
        {
          id: "c",
          text: "`lives` would hold `true` instead of a number",
          explanation: "No. `||` gives back one of its sides, so `lives` holds a number.",
        },
        {
          id: "d",
          text: "It always gives 3",
          explanation: "No. Any truthy number, such as 2, is kept.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "boolean-of-false-text",
      prompt: 'What does `Boolean("false")` give?',
      options: [
        {
          id: "a",
          text: "`true`",
          explanation: "Right. Any string with characters in it is truthy, whatever the words say.",
        },
        {
          id: "b",
          text: "`false`",
          explanation: "No. JavaScript does not read the words; only the empty string is falsy.",
        },
        {
          id: "c",
          text: '`"false"`',
          explanation: "No. `Boolean()` always gives back a boolean.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. `Boolean()` accepts any value.",
        },
      ],
      correct: ["a"],
    },
  ],
});
