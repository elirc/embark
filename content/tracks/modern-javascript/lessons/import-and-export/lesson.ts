import { defineLesson, files, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "import-and-export",
  track: "modern-javascript",
  title: "import and export",
  summary:
    "Split a program into modules: share values with named and default exports, import them under their own name or a new one, keep the rest private, and avoid files that import each other.",
  minutes: 25,
  access: "pro",
  concepts: ["modules", "imports", "exports", "default-exports", "module-scope"],
  glossary: [
    "module",
    "export",
    "named-export",
    "default-export",
    "module-scope",
    "circular-import",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-modules.mdx"),
      example: {
        files: {
          "main.js":
            'import { toCelsius, BOILING } from "./temperature.js";\n\nconsole.log(toCelsius(BOILING));\nconsole.log(toCelsius(50));\n',
          "temperature.js":
            "export function toCelsius(fahrenheit) {\n  return ((fahrenheit - 32) * 5) / 9;\n}\n\nexport const BOILING = 212;\n",
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "export-a-helper",
        type: "code",
        prompt:
          '`main.js` already imports `toCelsius` from `temperature.js`, but that file is empty, so the program stops before it starts with `SyntaxError: "./temperature.js" does not export anything called "toCelsius". It has no named exports.` Open `temperature.js`, write a function `toCelsius(fahrenheit)` that returns `(fahrenheit - 32) * 5 / 9`, and export it. Then run the program: it should print `68°F is 20°C`.',
        mode: "console",
        starter: files("code/export-a-helper/starter"),
        solution: files("code/export-a-helper/solution"),
        wrongExample: files("code/export-a-helper/wrong"),
        checks: [
          {
            type: "value",
            name: "celsius",
            expected: 20,
            message: "celsius in main.js should hold 68°F converted to Celsius.",
          },
          {
            type: "noHardcode",
            name: "celsius",
            mustDeriveFrom: ["fahrenheit"],
            message: "toCelsius should work out the answer from the number it is given.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "export" },
            file: "temperature.js",
            message: "temperature.js should export the function so main.js can import it.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "68°F is 20°C",
            message: "The console should show the temperature in both units.",
          },
        ],
        hints: [
          "Click `temperature.js` above the editor. The function goes there, not in `main.js`.",
          "Write the function as usual and put the word `export` in front of `function`. See the section on modules and [named export](/reference/named-export).",
          "export ________ toCelsius(fahrenheit) {\n  return ((__________ - 32) * 5) / 9;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-default-and-rename.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\nimport formatPrice, { CURRENCY } from "./money.js";\nimport { label as category, name } from "./item.js";\n\nrender({ title: name, category, price: formatPrice(2499), currency: CURRENCY });\n',
          "money.js":
            'export default function formatPrice(cents) {\n  return `$${(cents / 100).toFixed(2)}`;\n}\n\nexport const CURRENCY = "USD";\n',
          "item.js": 'export const label = "Lighting";\nexport const name = "Desk lamp";\n',
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "default-and-rename",
        type: "blanks",
        prompt:
          "`money.js` has a default export, a function that formats a price, and a named export `label`. `item.js` exports a different `label`, and `name`. Fill in the blanks so that `main.js` imports the default export under the name `formatPrice` and renames the item's label to `itemLabel`. The program should print `Item: Desk lamp` and then `Price: $24.99`.",
        mode: "console",
        starter: files("code/default-and-rename/starter"),
        solution: files("code/default-and-rename/solution"),
        blanks: [
          { id: "defaultName", answer: "formatPrice" },
          { id: "rename", answer: "as itemLabel" },
        ],
        wrongExample: files("code/default-and-rename/wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Item: Desk lamp\nPrice: $24.99",
            message:
              "The console should show the item line, then the price line, using both labels.",
          },
        ],
        hints: [
          "The default export is imported without curly brackets, before the comma.",
          "You choose the name of a default import yourself. A named import gets a new name with `as`. See the section on default exports and [default export](/reference/default-export).",
          'import ___________, { label } from "./money.js";\nimport { label __ _________, name } from "./item.js";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "badge-module",
        type: "code",
        prompt:
          "Build a badge card with helpers from another file. `text.js` has a named export `capitalize(word)` and a default export that cuts text down to a maximum length (inside `text.js` it is called `shorten(text, max)`). In `main.js`, import both from `./text.js`. Then write a function `makeBadge(name, team)` that returns an object with a `title` (the name with a capital first letter) and a `team` (the team shortened to 10 characters), and export it. The card should show `Ada` and `lighthouse…`.",
        mode: "canvas",
        starter: files("code/badge-module/starter"),
        solution: files("code/badge-module/solution"),
        wrongExample: files("code/badge-module/wrong"),
        checks: [
          {
            type: "call",
            fn: "makeBadge",
            args: ["ada", "lighthouse keepers"],
            expected: { title: "Ada", team: "lighthouse…" },
            message:
              "makeBadge should return an object whose title is the capitalized name and whose team is cut to 10 characters.",
          },
          {
            type: "call",
            fn: "makeBadge",
            args: ["bo", "rowing"],
            expected: { title: "Bo", team: "rowing" },
            message: "A team name of 10 characters or fewer should stay as it is.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Ada", team: "lighthouse…" }],
            message: "The card should show the badge that makeBadge builds for ada.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "export" },
            file: "main.js",
            message: "Export makeBadge from main.js, so other files could use it too.",
          },
        ],
        hints: [
          "Start with the import line: one name for the default export, then the named one in curly brackets.",
          "The default export has no curly brackets and takes whatever name you give it; `capitalize` keeps its own name inside them. See the section on default exports and [default export](/reference/default-export).",
          'import _______, { __________ } from "./text.js";\n\nexport function makeBadge(name, team) {\n  return { title: capitalize(____), team: shorten(____, __) };\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-module-scope.mdx"),
      example: {
        files: {
          "main.js":
            'import { addItem, describeCart } from "./cart.js";\n\naddItem("Tea", 450);\naddItem("Honey", 799);\nconsole.log(describeCart());\n\n// items lives inside cart.js, so main.js cannot see it:\nconsole.log(typeof items);\n',
          "cart.js":
            'import { formatPrice } from "./money.js";\n\nconst items = [];\n\nexport function addItem(name, cents) {\n  items.push({ name, cents });\n}\n\nexport function describeCart() {\n  const total = items.reduce((sum, item) => sum + item.cents, 0);\n  return `${items.length} items, ${formatPrice(total)}`;\n}\n',
          "money.js":
            "export function formatPrice(cents) {\n  return `$${(cents / 100).toFixed(2)}`;\n}\n",
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "module-scope",
        type: "predict",
        prompt:
          "`main.js` imports from `counter.js`, and both files print something. Read both files (click their names to switch), then type every line the program prints, in order.",
        mode: "console",
        starter: files("code/module-scope/starter"),
        solution: files("code/module-scope/starter"),
        answer: "counter.js runs\nmain.js runs\n1\n2\nundefined",
        wrongAnswer: "main.js runs\ncounter.js runs\n1\n2\n0",
        hints: [
          "Which file has to run first so that `next` exists when `main.js` uses it?",
          "Imported files run first, once. A variable that is not exported stays inside its own file. See the section on module scope and [module scope](/reference/module-scope).",
          "counter.js ____\nmain.js ____\n_\n_\n_________",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "break-the-circle",
        type: "fix",
        prompt:
          "This bakery program is split into files, but it never starts: `orders.js` and `prices.js` import from each other, and Hoist stops with an ImportError about a circle. Move `CURRENCY` into `settings.js` and export it from there, then make `prices.js` import it from `./settings.js`. The program should print `3 loaves: €10.50`.",
        mode: "console",
        starter: files("code/break-the-circle/starter"),
        solution: files("code/break-the-circle/solution"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3 loaves: €10.50",
            message: "The program should start and print the order summary.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "export" },
            file: "settings.js",
            message: "settings.js should export the value that both files need.",
          },
        ],
        hints: [
          "Follow the arrows in the error message. Which value does `prices.js` need from `orders.js`?",
          "Shared values belong in a file that imports nothing from the files that use it. See the section on module scope and [circular import](/reference/circular-import).",
          '// settings.js\nexport const ________ = "€";\n\n// prices.js\nimport { CURRENCY } from "./________.js";',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "import-a-named-export",
      prompt: "`temperature.js` has `export function toCelsius(f) { ... }`. Which line imports it?",
      options: [
        {
          id: "a",
          text: '`import { toCelsius } from "./temperature.js";`',
          explanation:
            "Right. A named export is imported by its name in curly brackets, from a path that starts with ./ and ends with .js.",
        },
        {
          id: "b",
          text: '`import toCelsius from "./temperature.js";`',
          explanation:
            "No. Without curly brackets you ask for the default export, and this file has none.",
        },
        {
          id: "c",
          text: '`import { toCelsius } from "./temperature";`',
          explanation: "No. Hoist needs the full file name, .js included.",
        },
        {
          id: "d",
          text: '`import { toCelsius } from "temperature.js";`',
          explanation:
            "No. Without ./ the name is treated as a package from the internet, which Hoist cannot load.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-as-does",
      prompt: 'What does `import { total as sum } from "./cart.js";` do?',
      options: [
        {
          id: "a",
          text: "Makes the `total` export of cart.js available in this file as `sum`",
          explanation:
            "Right. `as` renames the import in this file only. cart.js still calls it total.",
        },
        {
          id: "b",
          text: "Renames `total` to `sum` inside cart.js",
          explanation: "No. An import never changes the file it imports from.",
        },
        {
          id: "c",
          text: "Imports both `total` and `sum`",
          explanation: "No. It imports one value under one new name.",
        },
        {
          id: "d",
          text: "Adds the numbers `total` and `sum`",
          explanation: "No. `as` is a renaming word here, not arithmetic.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "private-variable",
      prompt:
        "`cart.js` declares `const items = [];` at its top level and does not export it. Which statement is true?",
      options: [
        {
          id: "a",
          text: "Only code in cart.js can read or change `items`",
          explanation:
            "Right. Each module has its own scope. Other files can reach it only through functions that cart.js exports.",
        },
        {
          id: "b",
          text: "Every file that imports anything from cart.js can read `items`",
          explanation: "No. An import brings in only the names it lists.",
        },
        {
          id: "c",
          text: "`items` becomes a global variable",
          explanation: "No. Top-level variables in a module stay in that module.",
        },
        {
          id: "d",
          text: "The program stops, because unexported variables are not allowed",
          explanation: "No. Most of a module's variables are usually private, and that is fine.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "fix-a-circle",
      prompt:
        "`orders.js` and `prices.js` import from each other, and Hoist reports a circle. What is the best fix?",
      options: [
        {
          id: "a",
          text: "Move what both need into a third file that both import",
          explanation:
            "Right. Then the arrows point one way: orders.js and prices.js both depend on the small shared file.",
        },
        {
          id: "b",
          text: "Import the files in the other order in main.js",
          explanation: "No. The circle is between the two files, whatever main.js does.",
        },
        {
          id: "c",
          text: "Copy the shared value into both files",
          explanation:
            "It would run, but now the value lives in two places and they can drift apart. A shared file keeps one copy.",
        },
        {
          id: "d",
          text: "Put every file's code into main.js",
          explanation: "No. That throws away the point of splitting the program into modules.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "how-many-defaults",
      prompt: "How many default exports can one module have?",
      options: [
        {
          id: "a",
          text: "At most one",
          explanation:
            "Right. The default is the file's main value. Named exports have no such limit.",
        },
        {
          id: "b",
          text: "Exactly one, always",
          explanation: "No. Many modules have only named exports and no default.",
        },
        {
          id: "c",
          text: "As many as you like",
          explanation: "No. A second `export default` is a syntax error.",
        },
        {
          id: "d",
          text: "One per function in the file",
          explanation: "No. The limit is per file, not per function.",
        },
      ],
      correct: ["a"],
    },
  ],
});
