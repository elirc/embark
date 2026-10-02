import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comment, the import and the rough notes locked. */
const notes = [{ file: "main.js", fromLine: 1, toLine: 12 }];

/** The card as the starting file renders it: every field is a plain copy of a rough note. */
const RAW_CARD = {
  title: "   red LENTIL soup   ",
  serves: 3,
  time: 75,
  portion: 1450,
  costPerBowl: 7,
  ingredients: "INGREDIENTS: red lentils;onion;carrots;garlic;cumin;vegetable stock",
  tip: "ADD A SQUEEZE OF LEMON JUST BEFORE SERVING.",
};

/** The card at the end of each practice step. Checks compare the whole `render` call with it. */
const AFTER_TRIM = { ...RAW_CARD, title: "red LENTIL soup" };
const AFTER_CASE = {
  ...AFTER_TRIM,
  title: "red lentil soup",
  tip: "add a squeeze of lemon just before serving.",
};
const AFTER_CAPITALS = {
  ...AFTER_CASE,
  title: "Red lentil soup",
  tip: "Add a squeeze of lemon just before serving.",
};
const AFTER_INGREDIENTS = {
  ...AFTER_CAPITALS,
  ingredients: "red lentils, onion, carrots, garlic, cumin, vegetable stock",
};
const AFTER_TIME = { ...AFTER_INGREDIENTS, serves: "3 bowls", time: "1 h 15 min" };
const FINISHED = { ...AFTER_TIME, portion: "483 g", costPerBowl: "2.33" };

/** A helperCalls check: the card was rendered with exactly these fields. */
const cardShows = (card: Record<string, unknown>, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  sequence: [{ fn: "render", args: [card] }],
  message,
});

export default defineProject({
  slug: "recipe-card",
  track: "first-steps",
  title: "Recipe card",
  pitch:
    "Turn a page of rough recipe notes into a tidy card. The notes for a red lentil soup have stray spaces, shouting capitals, semicolons instead of commas and bare numbers. Step by step you will clean them up with string methods, cut out the parts you need with indexOf and slice, build readable text with template literals, and turn minutes, grams and costs into hours, portions and prices. Every change shows up on the card straight away, and nothing is ever retyped by hand.",
  minutes: 150,
  access: "free",
  concepts: [
    "string-methods",
    "method-chaining",
    "string-indexes",
    "slicing",
    "template-literals",
    "arithmetic",
    "rounding",
    "variables",
  ],
  prerequisites: [
    "first-steps/printing",
    "first-steps/variables",
    "first-steps/numbers",
    "first-steps/strings",
  ],
  mode: "canvas",
  helpers: ["hoist/card"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: rough recipe notes that your code turns into a tidy card.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "String methods, slicing, template literals and rounding numbers.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished card and see where each row comes from.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "meet-the-card",
      title: "Meet the card",
      summary: "How render shows a card, how your file is laid out, and your first method: trim.",
      kind: "concept",
      body: mdx("steps/04-meet-the-card.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst name = "   Morning oats   ";\nconst neat = name.trim();\n\nconsole.log(`Before: "${name}"`);\nconsole.log(`After: "${neat}"`);\n\nrender({ title: neat, serves: 2, time: "10 min" });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "trim-the-title",
      title: "Trim the title",
      summary: "Remove the stray spaces around the title.",
      kind: "practice",
      body: mdx("steps/05-trim-the-title.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "trim-title",
          text: "Change `title` so it holds `rawTitle` with the spaces at both ends removed.",
          checks: [
            {
              type: "value",
              name: "title",
              expected: "red LENTIL soup",
              message:
                "`title` should hold the rough title with no spaces at the start or the end, and nothing else changed.",
            },
            {
              type: "output",
              mode: "contains",
              expected: 'Title: "red LENTIL soup"',
              message: "The console line should show the title with no spaces inside the quotes.",
            },
            cardShows(
              AFTER_TRIM,
              "The card should show the trimmed title, with every other row still a copy of its rough note.",
            ),
          ],
          hints: [
            "One method call on `rawTitle` does the whole job.",
            "trim() gives back a copy of a string without the spaces at its ends. You call it with a dot after the string, as in the Meet the card step.",
            "const title = rawTitle.____();",
          ],
        },
      ],
      filesAfter: files("after/trim-the-title"),
    },
    {
      id: "changing-case",
      title: "Changing case",
      summary: "Turn text into lower case or capitals, and chain one method after another.",
      kind: "concept",
      body: mdx("steps/06-changing-case.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst shout = "  FRESH MINT TEA ";\nconst calm = shout.trim().toLowerCase();\n\nconsole.log(`"${shout}"`);\nconsole.log(`"${shout.toLowerCase()}"`);\nconsole.log(`"${calm}"`);\n\nrender({ title: calm, label: calm.toUpperCase() });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "calm-the-capitals",
      title: "Calm the capitals",
      summary: "Put the title and the tip in lower case.",
      kind: "practice",
      body: mdx("steps/07-calm-the-capitals.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "lower-case-title",
          text: "Chain `toLowerCase()` after `trim()` so the title has no capital letters.",
          checks: [
            {
              type: "value",
              name: "title",
              expected: "red lentil soup",
              message: "`title` should be trimmed and entirely in lower case.",
            },
          ],
          hints: [
            "Keep the trim() you already have and add one more method after it.",
            "toLowerCase() gives back a copy with every letter in lower case. Chained methods run from left to right, each on the result of the one before, as in the Changing case step.",
            "const title = rawTitle.trim().___________();",
          ],
        },
        {
          id: "lower-case-tip",
          text: "Change `tip` so it holds `rawTip` in lower case.",
          checks: [
            {
              type: "value",
              name: "tip",
              expected: "add a squeeze of lemon just before serving.",
              message: "`tip` should hold the rough tip with every letter in lower case.",
            },
            cardShows(
              AFTER_CASE,
              "The card should show the title and the tip in lower case, with the other rows unchanged.",
            ),
          ],
          hints: [
            "It is the same method you just used on the title.",
            "Call the method on rawTip, the rough note, and keep the result in tip. The tip has no extra spaces, so trim() is not needed.",
            "const tip = rawTip.___________();",
          ],
        },
      ],
      filesAfter: files("after/calm-the-capitals"),
    },
    {
      id: "positions-and-slices",
      title: "Positions and slices",
      summary: "Count characters from 0, cut out pieces with slice, and capitalise a first letter.",
      kind: "concept",
      body: mdx("steps/08-positions-and-slices.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst word = "pancake";\nconsole.log(word.length);\nconsole.log(word.slice(0, 3));\nconsole.log(word.slice(3));\n\nconst first = word.slice(0, 1).toUpperCase();\nconst rest = word.slice(1);\nconsole.log(first + rest);\n\n// The same in one line:\nconst neat = word.slice(0, 1).toUpperCase() + word.slice(1);\n\nrender({ title: neat, letters: word.length });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "capital-letters",
      title: "Capital letters",
      summary: "Give the title and the tip a capital first letter.",
      kind: "practice",
      body: mdx("steps/09-capital-letters.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "capitalise-title",
          text: "Keep the lower-case title in its own variable, then build `title` from its first character in capitals and the rest of it.",
          checks: [
            {
              type: "value",
              name: "title",
              expected: "Red lentil soup",
              message:
                "`title` should start with a capital letter, with every other letter in lower case.",
            },
            {
              type: "noHardcode",
              name: "title",
              mustDeriveFrom: ["rawTitle"],
              message:
                "Work the title out from `rawTitle` with methods, rather than typing the tidy title in quotes.",
            },
          ],
          hints: [
            "You need two pieces: the first character and everything after it. Change only the first piece.",
            "slice(0, 1) gives the first character and slice(1) gives the rest. Join the pieces with +. The Positions and slices step shows the pattern.",
            "const plainTitle = rawTitle.trim().toLowerCase();\nconst title = plainTitle.slice(_, _).___________() + plainTitle.slice(_);",
          ],
        },
        {
          id: "capitalise-tip",
          text: "Do the same for `tip`, so it starts with a capital letter.",
          checks: [
            {
              type: "value",
              name: "tip",
              expected: "Add a squeeze of lemon just before serving.",
              message: "`tip` should start with a capital letter and read like a normal sentence.",
            },
            {
              type: "noHardcode",
              name: "tip",
              mustDeriveFrom: ["rawTip"],
              message:
                "Work the tip out from `rawTip` with methods, rather than typing the tidy tip in quotes.",
            },
            cardShows(
              AFTER_CAPITALS,
              "The card should show the title and the tip, each with one capital letter at the start.",
            ),
          ],
          hints: [
            "Copy the two lines you wrote for the title and change the names.",
            "First keep rawTip in lower case in its own variable, such as plainTip. Then join its first character in capitals to the rest of it.",
            "const plainTip = rawTip.___________();\nconst tip = plainTip.slice(_, _).___________() + plainTip.slice(_);",
          ],
        },
      ],
      filesAfter: files("after/capital-letters"),
    },
    {
      id: "finding-and-replacing",
      title: "Finding and replacing",
      summary: "Find a character with indexOf, and swap text with replace and replaceAll.",
      kind: "concept",
      body: mdx("steps/10-finding-and-replacing.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst note = "SHOPPING: eggs/milk/bread";\nconsole.log(note.indexOf(":"));\nconsole.log(note.indexOf("?"));\n\nconst start = note.indexOf(":") + 2;\nconst list = note.slice(start);\nconsole.log(list);\nconsole.log(list.replace("/", ", "));\nconsole.log(list.replaceAll("/", ", "));\n\nrender({ title: "Shopping", items: list.replaceAll("/", ", ") });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-ingredient-list",
      title: "The ingredient list",
      summary: "Cut off the label and put commas between the ingredients.",
      kind: "practice",
      body: mdx("steps/11-the-ingredient-list.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "drop-the-label",
          text: "Use `indexOf` to find the colon in `rawIngredients`, keep the part after the colon and its space in a new variable called `list`, and show it on the card with `const ingredients = list;`.",
          checks: [
            {
              type: "value",
              name: "list",
              expected: "red lentils;onion;carrots;garlic;cumin;vegetable stock",
              message:
                "`list` should start at the first ingredient, with the label, the colon and the space after it gone.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "indexOf" },
              message:
                "Find where the label ends with indexOf, instead of counting the characters yourself.",
            },
          ],
          hints: [
            "Two moves: find the position of the colon, then slice from a little after it.",
            'rawIngredients.indexOf(":") gives the position of the colon. The first ingredient starts two characters later, after the colon and the space. See the Finding and replacing step.',
            'const listStart = rawIngredients.indexOf("_") + _;\nconst list = rawIngredients.slice(_________);\nconst ingredients = ____;',
          ],
        },
        {
          id: "commas-between-ingredients",
          text: "Change `ingredients` so it holds `list` with every `;` swapped for a comma and a space.",
          checks: [
            {
              type: "value",
              name: "ingredients",
              expected: "red lentils, onion, carrots, garlic, cumin, vegetable stock",
              message: "Every semicolon in `ingredients` should be a comma followed by a space.",
            },
            {
              type: "noHardcode",
              name: "ingredients",
              mustDeriveFrom: ["rawIngredients"],
              message:
                "Work the list out from `rawIngredients`, rather than typing the tidy list in quotes.",
            },
            cardShows(
              AFTER_INGREDIENTS,
              "The card should show the ingredients without their label, separated by commas.",
            ),
          ],
          hints: [
            "There are five semicolons. One method can change all of them at once.",
            "replace() changes only the first match; replaceAll() changes every one. Call it on list, the variable you made in the last task.",
            'const ingredients = list.__________("_", "__");',
          ],
        },
      ],
      filesAfter: files("after/the-ingredient-list"),
    },
    {
      id: "numbers-into-text",
      title: "Numbers into text",
      summary:
        "Place numbers in text with template literals, and split a number with Math.floor and %.",
      kind: "concept",
      body: mdx("steps/12-numbers-into-text.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst eggs = 2;\nconst seconds = 390;\n\nconsole.log(seconds / 60);\nconst wholeMinutes = Math.floor(seconds / 60);\nconst leftOver = seconds % 60;\nconsole.log(wholeMinutes, leftOver);\n\nrender({\n  title: "Soft-boiled eggs",\n  makes: `${eggs} eggs`,\n  timer: `${wholeMinutes} min ${leftOver} s`,\n});\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "servings-and-time",
      title: "Servings and time",
      summary: "Add words to the serves row and show the time in hours and minutes.",
      kind: "practice",
      body: mdx("steps/13-servings-and-time.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "bowls",
          text: "Use a template literal so `serves` holds `rawBowls` followed by a space and the word `bowls`.",
          checks: [
            {
              type: "value",
              name: "serves",
              expected: "3 bowls",
              message:
                "`serves` should be text: the number of bowls, a space, then the word bowls.",
            },
            {
              type: "noHardcode",
              name: "serves",
              mustDeriveFrom: ["rawBowls"],
              message: "Place `rawBowls` inside the text, rather than typing the number yourself.",
            },
          ],
          hints: [
            "The text is written between backticks, not quotes.",
            "Inside backticks, ${...} places a value into the text. The Numbers into text step has an example with eggs.",
            "const serves = `${________} _____`;",
          ],
        },
        {
          id: "hours-and-minutes",
          text: "Work out `hours` and `minutes` from `rawMinutes`, then build `time` so it reads `1 h 15 min`.",
          checks: [
            {
              type: "value",
              name: "hours",
              expected: 1,
              message: "`hours` should be the number of whole hours in `rawMinutes`.",
            },
            {
              type: "value",
              name: "minutes",
              expected: 15,
              message: "`minutes` should be the number of minutes left over after the whole hours.",
            },
            {
              type: "value",
              name: "time",
              expected: "1 h 15 min",
              message:
                "`time` should read like the example in the task, built from `hours` and `minutes`.",
            },
            {
              type: "noHardcode",
              name: "time",
              mustDeriveFrom: ["rawMinutes"],
              message:
                "Work the time out from `rawMinutes`, so the card stays right if the cooking time changes.",
            },
            cardShows(
              AFTER_TIME,
              "The card should show the number of bowls and the time in hours and minutes.",
            ),
          ],
          hints: [
            "An hour has 60 minutes. You need one division rounded down, and one remainder.",
            "Math.floor(rawMinutes / 60) gives the whole hours, and rawMinutes % 60 gives the minutes left over. Then use a template literal, as in the Numbers into text step.",
            "const hours = Math.floor(__________ / __);\nconst minutes = __________ % __;\nconst time = `${_____} h ${_______} min`;",
          ],
        },
      ],
      filesAfter: files("after/servings-and-time"),
    },
    {
      id: "rounding",
      title: "Rounding",
      summary: "Round to a whole number with Math.round, or to decimal places with toFixed.",
      kind: "concept",
      body: mdx("steps/14-rounding.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst share = 10 / 3;\nconsole.log(share);\nconsole.log(Math.round(share));\nconsole.log(share.toFixed(2));\nconsole.log((2.5).toFixed(2));\n\nrender({\n  title: "Bread for three",\n  slicesEach: Math.round(20 / 3),\n  weightEach: `${(800 / 3).toFixed(1)} g`,\n});\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "per-bowl",
      title: "Per bowl",
      summary: "Work out the portion and the cost of one bowl, rounded.",
      kind: "practice",
      body: mdx("steps/15-per-bowl.mdx"),
      readOnly: notes,
      tasks: [
        {
          id: "portion-size",
          text: "Divide `rawPotGrams` by `rawBowls`, round to a whole number, and make `portion` read like `500 g`.",
          checks: [
            {
              type: "value",
              name: "portion",
              expected: "483 g",
              message:
                "`portion` should be text: the grams in one bowl as a whole number, a space, then g.",
            },
            {
              type: "noHardcode",
              name: "portion",
              mustDeriveFrom: ["rawPotGrams", "rawBowls"],
              message:
                "Work the portion out from `rawPotGrams` and `rawBowls`, rather than typing the answer.",
            },
          ],
          hints: [
            "Divide first, then round, then add the unit.",
            "Math.round(x) rounds to the nearest whole number. A template literal can hold the whole calculation inside ${...}. See the Rounding step.",
            "const portion = `${Math.round(___________ / ________)} _`;",
          ],
        },
        {
          id: "cost-per-bowl",
          text: "Divide `rawCost` by `rawBowls` and round to two decimal places with `toFixed`.",
          checks: [
            {
              type: "value",
              name: "costPerBowl",
              expected: "2.33",
              message:
                "`costPerBowl` should be the cost of one bowl, rounded to two decimal places.",
            },
            {
              type: "noHardcode",
              name: "costPerBowl",
              mustDeriveFrom: ["rawCost", "rawBowls"],
              message:
                "Work the cost out from `rawCost` and `rawBowls`, rather than typing the answer.",
            },
            cardShows(
              FINISHED,
              "The finished card should show the portion in grams and the cost per bowl with two decimal places.",
            ),
          ],
          hints: [
            "toFixed is a method of numbers. Make sure it is called on the answer of the division.",
            "A method call happens before /, so put the division in round brackets first, as the Rounding step shows. toFixed(2) keeps two decimal places.",
            "const costPerBowl = (_______ / ________).toFixed(_);",
          ],
        },
      ],
      filesAfter: files("after/per-bowl"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "String methods, slices, template literals and rounding, on one card.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your recipe card further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a row for the cost of the whole pot, rounded to two decimal places.",
    "Show the time as 1:15, using padStart to write the minutes with two digits.",
    "Write rough notes for a recipe of your own and tidy them into a second card.",
  ],
});
