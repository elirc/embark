import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const STOCK_HEAD = ["const stock = { apples: 12, pears: 0, plums: 7 };", 'const fruit = "plums";'];
const STOCK_TAIL = ["console.log(`${fruit}: ${count}`);"];

const LAMP = js(
  'const lamp = { color: "red", watts: 40 };',
  "lamp.watts = 60;",
  'lamp.room = "hall";',
  "delete lamp.color;",
  "console.log(lamp.watts);",
  "console.log(lamp.color);",
  "console.log(lamp);",
);

const laps = (self: string, method: string) =>
  js(
    "const laps = {",
    '  label: "Laps",',
    "  count: 0,",
    "  add() {",
    `    ${self}.count = this.count + 1;`,
    "  },",
    "  report() {",
    "    return `${this.label}: ${this.count}`;",
    "  },",
    "};",
    "laps.add();",
    "laps.add();",
    `console.log(laps.${method}());`,
  );

const ROUND = ["", "const round = { Ana: 7, Ben: 4, Cleo: 9 };", "console.log(totalScore(round));"];

export default defineLesson({
  slug: "objects",
  track: "arrays-and-objects",
  title: "Objects: properties and methods",
  summary:
    "Group values under names with objects, read and change properties with dots and brackets, give objects methods, and list their keys and values.",
  minutes: 30,
  access: "pro",
  concepts: ["objects", "properties", "methods", "bracket-notation", "object-keys"],
  glossary: ["object", "key", "property", "dot-notation", "bracket-notation", "method", "this"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-what-an-object-is.mdx"),
      example: {
        files: {
          "main.js": js(
            "const plant = {",
            '  title: "Snake plant",',
            '  light: "low",',
            "  waterEvery: 14,",
            "  indoor: true,",
            "};",
            "console.log(plant.title);",
            "console.log(plant.waterEvery);",
            "console.log(plant.titel);",
            "console.log(plant);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fern-card",
        type: "code",
        prompt:
          'The card helper draws any object as a card: `title` becomes the heading and every other property becomes a row. Declare a `const` called `fern` that holds an object with four properties: `title` set to `"Maidenhair fern"`, `light` set to `"bright"`, `waterEvery` set to the number `3`, and `indoor` set to `true`. The last line draws the card.',
        mode: "canvas",
        starter: {
          "main.js": js(
            'import { render } from "hoist/card";',
            "",
            "// Declare fern here.",
            "",
            "render(fern);",
          ),
        },
        solution: {
          "main.js": js(
            'import { render } from "hoist/card";',
            "",
            "// Declare fern here.",
            "const fern = {",
            '  title: "Maidenhair fern",',
            '  light: "bright",',
            "  waterEvery: 3,",
            "  indoor: true,",
            "};",
            "",
            "render(fern);",
          ),
        },
        wrongExample: {
          "main.js": js(
            'import { render } from "hoist/card";',
            "",
            "const fern = {",
            '  title: "Maidenhair fern",',
            '  light: "bright",',
            '  waterEvery: "3",',
            "  indoor: true,",
            "};",
            "",
            "render(fern);",
          ),
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Maidenhair fern" }],
            message: "The card's heading should be the fern's name, from its title property.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ light: "bright", indoor: true }],
            message: "The card should show the fern's light level and that it lives indoors.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ waterEvery: 3 }],
            message: "The card should show how many days pass between waterings, as a number.",
          },
        ],
        hints: [
          "Start with `const fern = {` and end with `};`. Put one property on each line.",
          "Each property is a key, a colon and a value, with a comma after it. Text goes in quotes; numbers and `true` do not. See the section on what an object is and [object](/reference/object).",
          'const fern = {\n  title: "_______________",\n  light: "______",\n  waterEvery: _,\n  indoor: ____,\n};',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-brackets-and-changes.mdx"),
      example: {
        files: {
          "main.js": js(
            'const settings = { theme: "dark", "font size": 16 };',
            'console.log(settings["font size"]);',
            "",
            "const stock = { apples: 12, pears: 0, plums: 7 };",
            'const fruit = "plums";',
            "console.log(stock[fruit]);",
            "console.log(stock.fruit);",
            "",
            "stock.pears = 30;",
            "stock.cherries = 50;",
            "delete stock.apples;",
            "console.log(stock);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stock-lookup",
        type: "fix",
        prompt:
          "This program should print how many of the fruit named in `fruit` are in stock: `plums: 7`. It prints `plums: undefined` instead. Fix the lookup so that it uses the key held in `fruit`.",
        mode: "console",
        starter: {
          "main.js": js(...STOCK_HEAD, "const count = stock.fruit;", ...STOCK_TAIL),
        },
        solution: {
          "main.js": js(...STOCK_HEAD, "const count = stock[fruit];", ...STOCK_TAIL),
        },
        wrongExample: {
          "main.js": js(...STOCK_HEAD, 'const count = stock["fruit"];', ...STOCK_TAIL),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "plums: 7",
            message: "The console should show the fruit and how many of it are in stock.",
          },
          {
            type: "noHardcode",
            name: "count",
            mustDeriveFrom: ["fruit"],
            message:
              "count should be looked up with the key held in fruit, so it changes when fruit changes.",
          },
        ],
        hints: [
          "`stock.fruit` looks for a key with the letters f-r-u-i-t. Is there one?",
          "When the key is inside a variable, put the variable in square brackets with no quotes, so JavaScript uses its value. See the section on brackets and changes and [bracket notation](/reference/bracket-notation).",
          "const count = stock[_____];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lamp-changes",
        type: "predict",
        prompt:
          "The program changes, adds and removes properties, then prints. Type the three lines it prints. Write the object the way the console shows it, with strings in double quotes. Then run it to check.",
        mode: "console",
        starter: { "main.js": LAMP },
        solution: { "main.js": LAMP },
        answer: '60\nundefined\n{ watts: 60, room: "hall" }',
        wrongAnswer: '40\nred\n{ color: "red", watts: 60, room: "hall" }',
        hints: [
          "Go line by line and keep a note of what the object holds after each change.",
          "Assigning to an existing key changes it, assigning to a new key adds it at the end, and `delete` removes one. A missing key reads as `undefined`. See the section on brackets and changes and [property](/reference/property).",
          '60\n_________\n{ watts: __, room: "____" }',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-methods-and-keys.mdx"),
      example: {
        files: {
          "main.js": js(
            "const timer = {",
            '  label: "Tea",',
            "  seconds: 180,",
            "  describe() {",
            "    return `${this.label}: ${this.seconds / 60} minutes`;",
            "  },",
            "};",
            "console.log(timer.describe());",
            "",
            "const scores = { Ana: 7, Ben: 4, Cleo: 9 };",
            "for (const player of Object.keys(scores)) {",
            "  console.log(player, scores[player]);",
            "}",
            "console.log(Object.values(scores).length);",
            "console.log(Object.entries(scores));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lap-counter",
        type: "blanks",
        prompt:
          "The `laps` object counts laps with two methods. `add` should raise its own `count` by one, and the last line should print the report: `Laps: 2`. Fill in the two blanks.",
        mode: "console",
        starter: { "main.js": laps("{{self}}", "{{method}}") },
        solution: { "main.js": laps("this", "report") },
        blanks: [
          { id: "self", answer: "this", accept: ["laps"] },
          { id: "method", answer: "report" },
        ],
        wrongExample: {
          "main.js": laps("this", "report").replace("    this.count =", "    count ="),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Laps: 2",
            message: "The console should show the report after two laps.",
          },
          {
            type: "call",
            fn: "laps.report",
            args: [],
            expected: "Laps: 2",
            message: "After two calls to add, the report method should give back the label and 2.",
          },
        ],
        hints: [
          "One blank names the object the method was called on. The other names the method that builds the text.",
          "Inside a method, `this` is the object before the dot in the call, so `this.count` is the object's own count. Call a method with its name and round brackets. See the section on methods and [this](/reference/this).",
          "____.count = this.count + 1;\nconsole.log(laps.______());",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "total-score",
        type: "code",
        prompt:
          "Write a function `totalScore(scores)`. It takes an object whose values are numbers, such as `{ Ana: 7, Ben: 4, Cleo: 9 }`, and returns the sum of all the values. An empty object gives `0`. Use `Object.values` to get the numbers.",
        mode: "console",
        starter: {
          "main.js": js("// Write totalScore(scores) here.", "", ...ROUND),
        },
        solution: {
          "main.js": js(
            "// Write totalScore(scores) here.",
            "function totalScore(scores) {",
            "  let total = 0;",
            "  for (const points of Object.values(scores)) {",
            "    total = total + points;",
            "  }",
            "  return total;",
            "}",
            ...ROUND,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function totalScore(scores) {",
            "  let total = 0;",
            "  for (const points of Object.keys(scores)) {",
            "    total = total + points;",
            "  }",
            "  return total;",
            "}",
            ...ROUND,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "totalScore",
            args: [{ Ana: 7, Ben: 4, Cleo: 9 }],
            expected: 20,
            message: "totalScore should add up every value in the object.",
          },
          {
            type: "call",
            fn: "totalScore",
            args: [{ Dev: 12, Eli: 0.5 }],
            expected: 12.5,
            message: "totalScore should work for any keys and any number of players.",
          },
          {
            type: "call",
            fn: "totalScore",
            args: [{}],
            expected: 0,
            message: "An object with no properties should give a total of 0.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "20",
            message: "The console should show the total for the round at the bottom of the file.",
          },
        ],
        hints: [
          "Get the numbers out of the object first. Then add them up as you would for any array.",
          "`Object.values(scores)` gives an array of the values only. Loop over it with `for...of` and keep a running total, or use `reduce`. `Object.keys` would give the names, not the points. See the section on methods and keys and [object](/reference/object).",
          "function totalScore(scores) {\n  let total = _;\n  for (const points of Object.______(scores)) {\n    total = total + ______;\n  }\n  return _____;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "objects-key-in-variable",
      prompt: 'With `const key = "price";`, which expression reads the `price` property of `item`?',
      options: [
        {
          id: "a",
          text: "`item[key]`",
          explanation:
            "Right. Brackets work out the variable first, then look up its value as the key.",
        },
        {
          id: "b",
          text: "`item.key`",
          explanation: "No. That looks for a key called key, not the key stored in the variable.",
        },
        {
          id: "c",
          text: '`item["key"]`',
          explanation: "No. The quotes make it the text key, so it is the same as item.key.",
        },
        {
          id: "d",
          text: "`item(key)`",
          explanation: "No. Round brackets call a function. An object is not a function.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "objects-missing-key",
      prompt: "What do you get when you read a key that an object does not have?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: "Right. A missing property reads as undefined, without any error.",
        },
        {
          id: "b",
          text: "A ReferenceError",
          explanation: "No. ReferenceError is for variable names that do not exist, not for keys.",
        },
        {
          id: "c",
          text: "`null`",
          explanation:
            "No. JavaScript never fills in null for you; a missing property is undefined.",
        },
        {
          id: "d",
          text: "An empty string",
          explanation: "No. Nothing is invented for a missing key; you get undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "objects-const-change",
      prompt: "After `const car = { seats: 4 };`, what does `car.seats = 5;` do?",
      options: [
        {
          id: "a",
          text: "Changes the property to 5",
          explanation:
            "Right. const stops the variable from being given a new value, not the object's properties from changing.",
        },
        {
          id: "b",
          text: "Stops with a TypeError",
          explanation:
            "No. That only happens for car = something else, which reassigns the variable.",
        },
        {
          id: "c",
          text: "Makes a second car object",
          explanation: "No. Assigning to a property changes the one object in place.",
        },
        {
          id: "d",
          text: "Nothing, because objects cannot change",
          explanation: "No. Objects can gain, change and lose properties at any time.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "objects-this-meaning",
      prompt: "In `shop.open()`, what does `this` mean inside the `open` method?",
      options: [
        {
          id: "a",
          text: "The `shop` object",
          explanation: "Right. Inside a method, this is the object the method was called on.",
        },
        {
          id: "b",
          text: "The `open` function",
          explanation: "No. this is the object before the dot, not the method itself.",
        },
        {
          id: "c",
          text: "The whole program",
          explanation: "No. When a method is called with a dot, this is that one object.",
        },
        {
          id: "d",
          text: "The last object you created",
          explanation: "No. It depends on how the method is called, not on when objects were made.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "objects-entries",
      prompt: "What does `Object.entries({ a: 1, b: 2 })` give back?",
      options: [
        {
          id: "a",
          text: '`[["a", 1], ["b", 2]]`',
          explanation: "Right. An array with one [key, value] pair per property, in order.",
        },
        {
          id: "b",
          text: '`["a", "b"]`',
          explanation: "No. That is what Object.keys gives.",
        },
        {
          id: "c",
          text: "`[1, 2]`",
          explanation: "No. That is what Object.values gives.",
        },
        {
          id: "d",
          text: "`3`",
          explanation: "No. Nothing is added up; you get a list of pairs.",
        },
      ],
      correct: ["a"],
    },
  ],
});
