import { defineLesson, mdx } from "@/lib/content/define";

const identityProgram =
  'const a = Symbol("tag");\nconst b = Symbol("tag");\nconsole.log(a === b);\nconsole.log(a === a);\nconsole.log(a.description);\n\nconst box = { [a]: "hidden", label: "box" };\nconsole.log(Object.keys(box).length);\nconsole.log(box[a]);\nconsole.log(JSON.stringify(box));\n';

const idTop = 'const ID = Symbol("id");\n\n// Write withId(record, id) and idOf(record) below.\n';
const idBottom =
  '\nconst lamp = withId({ name: "Desk lamp", id: "shop-12" }, 7);\nconsole.log(idOf(lamp), lamp.id);\nconsole.log(JSON.stringify(lamp));\n\n// The checks use this function. Leave it as it is.\nexport function inspect(name, id) {\n  const record = withId({ name }, id);\n  return [idOf(record), Object.keys(record), JSON.stringify(record)];\n}\n';

const priceTop = 'import { render } from "hoist/card";\n\n// Write price(cents) below.\n';
const priceBottom =
  '\nconst lamp = price(1250);\nrender({ title: "Desk lamp", price: `${lamp}`, forTwo: (lamp * 2).toFixed(2) });\n\n// The checks use this function. Leave it as it is.\nexport function convert(cents) {\n  const p = price(cents);\n  return [`${p}`, Number(p), p * 2, String(p)];\n}\n';

const shelfTop =
  'const shelf = {\n  books: [\n    { title: "Tide Tables", pages: 120 },\n    { title: "Night Garden", pages: 310 },\n    { title: "Paper Boats", pages: 95 },\n  ],\n  // Add the two protocol members here.\n';
const shelfBottom =
  '};\n\nexport const titles = [...shelf];\nexport const label = String(shelf);\nconsole.log(titles.join(" / "));\nconsole.log(label);\n\n// The checks use this function. Leave it as it is.\nexport function titlesOf(books) {\n  return [...{ ...shelf, books }];\n}\n';

const teamProgram = (key: string) =>
  `const team = {\n  members: ["Asha", "Bruno", "Chen"],\n  *[${key}]() {\n    for (const member of this.members) {\n      yield member;\n    }\n  },\n};\n\nfor (const member of team) {\n  console.log(\`Welcome, \${member}!\`);\n}\n`;

export default defineLesson({
  slug: "symbols-and-protocols",
  track: "modern-javascript",
  title: "Symbols and protocols",
  summary:
    "Make unique property keys with symbols, then use well-known symbols to plug your objects into the language: Symbol.iterator, Symbol.toPrimitive and Symbol.toStringTag.",
  minutes: 25,
  access: "pro",
  concepts: ["symbols", "protocols", "well-known-symbols", "iterables", "type-conversion"],
  glossary: ["symbol", "protocol", "well-known-symbol"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-symbols.mdx"),
      example: {
        files: {
          "main.js":
            'const ID = Symbol("id");\nconst lamp = { name: "Desk lamp", id: "shop-12" };\nlamp[ID] = 7;\n\nconsole.log(lamp.id, lamp[ID]);\nconsole.log(Object.keys(lamp));\nconsole.log(JSON.stringify(lamp));\nconsole.log(ID.description, typeof ID);\nconsole.log(String(ID));\nconsole.log(Symbol("id") === Symbol("id"));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "symbol-identity",
        type: "predict",
        prompt:
          "Two symbols with the same description, and an object with one symbol key. Read the program and type the six lines it prints.",
        mode: "console",
        starter: { "main.js": identityProgram },
        solution: { "main.js": identityProgram },
        answer: 'false\ntrue\ntag\n1\nhidden\n{"label":"box"}',
        wrongAnswer: 'true\ntrue\ntag\n2\nhidden\n{"tag":"hidden","label":"box"}',
        hints: [
          "Does the description decide whether two symbols are equal?",
          "Each `Symbol()` call makes a new value. Symbol keys are left out of `Object.keys` and `JSON.stringify`, but you can still read them with square brackets. See the section on symbols and [symbol](/reference/symbol).",
          '_____\ntrue\n___\n_\n______\n{"label":"___"}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "secret-id",
        type: "code",
        prompt:
          "Records from a shop already have their own `id`. Attach your own id without touching it. Write `withId(record, id)`, which stores `id` on the record under the `ID` symbol and returns the record, and `idOf(record)`, which reads it back. The program should print `7 shop-12`, and the JSON should still show only the shop's own fields.",
        mode: "console",
        starter: { "main.js": idTop + idBottom },
        solution: {
          "main.js":
            idTop +
            "function withId(record, id) {\n  record[ID] = id;\n  return record;\n}\n\nfunction idOf(record) {\n  return record[ID];\n}\n" +
            idBottom,
        },
        wrongExample: {
          "main.js":
            idTop +
            "function withId(record, id) {\n  record.id = id;\n  return record;\n}\n\nfunction idOf(record) {\n  return record.id;\n}\n" +
            idBottom,
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: '7 shop-12\n{"name":"Desk lamp","id":"shop-12"}',
            message:
              "The console should show your id next to the shop's id, then the record as JSON with only the shop's fields.",
          },
          {
            type: "call",
            fn: "inspect",
            args: ["Mug", 3],
            expected: [3, ["name"], '{"name":"Mug"}'],
            message:
              "Your id should be readable with idOf but left out of Object.keys and JSON.stringify.",
          },
        ],
        hints: [
          "A string key such as `id` would overwrite the shop's own field. Which kind of key cannot clash?",
          "Read and write a symbol key with square brackets: `record[ID]`. See the section on symbols and [symbol](/reference/symbol).",
          "function withId(record, id) {\n  record[__] = id;\n  return ______;\n}\n\nfunction idOf(record) {\n  return record[__];\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-protocols.mdx"),
      example: {
        files: {
          "main.js":
            'const temperature = {\n  celsius: 21,\n  [Symbol.toPrimitive](hint) {\n    if (hint === "number") return this.celsius;\n    return `${this.celsius}°C`;\n  },\n};\n\nconsole.log(`Today: ${temperature}`);\nconsole.log(temperature * 2);\nconsole.log(+temperature + 1);\nconsole.log(temperature + "!");\n\nconst shelf = { [Symbol.toStringTag]: "Shelf" };\nconsole.log(String(shelf));\nconsole.log(String({}));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-hint",
        type: "choice",
        prompt:
          "A `price` object has a `[Symbol.toPrimitive](hint)` method that returns `4.5` for the number hint and `$4.50` otherwise. The program prints `` `Total: ${price}` ``.",
        question: {
          id: "which-hint",
          prompt: "Which hint does the method receive, and what is printed?",
          options: [
            {
              id: "a",
              text: '`"string"`, so it prints `Total: $4.50`',
              explanation:
                "Right. A template literal needs text, so JavaScript asks for the string form.",
            },
            {
              id: "b",
              text: '`"number"`, so it prints `Total: 4.5`',
              explanation:
                "No. The number hint comes from arithmetic such as `price * 2` or `Number(price)`.",
            },
            {
              id: "c",
              text: '`"default"`, so it prints `Total: $4.50`',
              explanation:
                "No. The default hint comes from `+` between the object and another value, not from a template literal.",
            },
            {
              id: "d",
              text: "No hint: template literals print `[object Object]`",
              explanation:
                "No. That happens only when the object has no toPrimitive method and no text form of its own.",
            },
          ],
          correct: ["a"],
        },
        hints: [
          "What kind of value does a template literal put between its pieces of text?",
          "Template literals and `String()` ask for the string hint; arithmetic asks for the number hint. See the section on protocols and [well-known symbol](/reference/well-known-symbol).",
          "The hint is the one named after text.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "price-tag",
        type: "code",
        prompt:
          'Write a function `price(cents)` that returns an object holding `cents` with a `[Symbol.toPrimitive](hint)` method. For the `"number"` hint it returns the amount in dollars (`1250` cents is `12.5`). For any other hint it returns text with a dollar sign and two decimals, like `$12.50`. The card then shows the price and the price for two.',
        mode: "canvas",
        starter: { "main.js": priceTop + priceBottom },
        solution: {
          "main.js":
            priceTop +
            'function price(cents) {\n  return {\n    cents,\n    [Symbol.toPrimitive](hint) {\n      const dollars = this.cents / 100;\n      if (hint === "number") return dollars;\n      return `$${dollars.toFixed(2)}`;\n    },\n  };\n}\n' +
            priceBottom,
        },
        wrongExample: {
          "main.js":
            priceTop +
            'function price(cents) {\n  return {\n    cents,\n    [Symbol.toPrimitive](hint) {\n      if (hint === "number") return this.cents;\n      return `$${(this.cents / 100).toFixed(2)}`;\n    },\n  };\n}\n' +
            priceBottom,
        },
        checks: [
          {
            type: "call",
            fn: "convert",
            args: [450],
            expected: ["$4.50", 4.5, 9, "$4.50"],
            tolerance: 1e-9,
            message:
              "A price should turn into text like $4.50, and into a number of dollars in arithmetic.",
          },
          {
            type: "call",
            fn: "convert",
            args: [5],
            expected: ["$0.05", 0.05, 0.1, "$0.05"],
            tolerance: 1e-9,
            message: "Small amounts should keep two decimals in the text form.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ price: "$12.50", forTwo: "25.00" }],
            message: "The card should show the lamp's price as text and the price for two.",
          },
        ],
        hints: [
          "The object needs two things: the `cents` it was given, and a method whose name is in square brackets.",
          '`[Symbol.toPrimitive](hint)` gets `"number"`, `"string"` or `"default"` and must return a simple value. `this.cents` reads the object\'s own cents. See the section on protocols and [protocol](/reference/protocol).',
          '// The body of the toPrimitive method:\nconst dollars = this.cents / ___;\nif (hint === "______") return dollars;\nreturn `$${dollars.toFixed(_)}`;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "iterable-shelf",
        type: "code",
        prompt:
          'Give `shelf` two protocol members. First, a generator method `*[Symbol.iterator]()` that yields the `title` of every book in `this.books`, so that `[...shelf]` lists the titles. Second, a `[Symbol.toStringTag]` property with the value `"Shelf"`, so that `String(shelf)` gives `[object Shelf]`.',
        mode: "console",
        starter: { "main.js": shelfTop + shelfBottom },
        solution: {
          "main.js":
            shelfTop +
            '  *[Symbol.iterator]() {\n    for (const book of this.books) {\n      yield book.title;\n    }\n  },\n  [Symbol.toStringTag]: "Shelf",\n' +
            shelfBottom,
        },
        wrongExample: {
          "main.js":
            shelfTop +
            '  *[Symbol.iterator]() {\n    for (const book of this.books) {\n      yield book.title;\n    }\n  },\n  [Symbol.toStringTag]() {\n    return "Shelf";\n  },\n' +
            shelfBottom,
        },
        checks: [
          {
            type: "value",
            name: "titles",
            expected: ["Tide Tables", "Night Garden", "Paper Boats"],
            message: "Spreading the shelf should give the titles of its books, in order.",
          },
          {
            type: "call",
            fn: "titlesOf",
            args: [[{ title: "Rain Songs", pages: 64 }]],
            expected: ["Rain Songs"],
            message: "The iterator should read the books of the object it belongs to, this.books.",
          },
          {
            type: "value",
            name: "label",
            expected: "[object Shelf]",
            message: "Turning the shelf into a string should show its tag.",
          },
        ],
        hints: [
          "Add the members inside the object, after `books`, each followed by a comma.",
          "A generator method is written `*[Symbol.iterator]() { ... }`. `Symbol.toStringTag` is a plain value, not a method. See the section on protocols and [well-known symbol](/reference/well-known-symbol).",
          '  *[Symbol.________]() {\n    for (const book of this._____) {\n      _____ book.title;\n    }\n  },\n  [Symbol.___________]: "Shelf",',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "team-iterator",
        type: "fix",
        prompt:
          "`team` is meant to be iterable, but the loop stops with `TypeError: team is not iterable`. Fix the object so the loop welcomes `Asha`, `Bruno` and `Chen`, one line each.",
        mode: "console",
        starter: { "main.js": teamProgram('Symbol("iterator")') },
        solution: { "main.js": teamProgram("Symbol.iterator") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Welcome, Asha!\nWelcome, Bruno!\nWelcome, Chen!",
            message: "The loop should welcome every member of the team, one per line.",
          },
        ],
        hints: [
          "The method has a symbol for a name. Is it the symbol that `for...of` looks for?",
          "Every `Symbol(...)` call makes a new, unrelated symbol. `for...of` looks only for the well-known one stored on `Symbol`. See the section on protocols and [well-known symbol](/reference/well-known-symbol).",
          "  *[Symbol.________]() {",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "symbols-equal",
      prompt: 'What is `Symbol("a") === Symbol("a")`?',
      options: [
        {
          id: "a",
          text: "`false`",
          explanation: "Right. Every Symbol call makes a new value, whatever its description.",
        },
        {
          id: "b",
          text: "`true`",
          explanation: "No. The description is only a label; it does not make symbols equal.",
        },
        {
          id: "c",
          text: "A TypeError",
          explanation: "No. Symbols can be compared with === like any value.",
        },
        {
          id: "d",
          text: '`"a"`',
          explanation: "No. === always gives true or false.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "skips-symbol-keys",
      prompt: "Which of these leaves out properties whose keys are symbols?",
      options: [
        {
          id: "a",
          text: "`JSON.stringify(obj)`",
          explanation: "Right. JSON has no symbols, so those properties are skipped.",
        },
        {
          id: "b",
          text: "`obj[key]` with the symbol as `key`",
          explanation: "No. Square brackets with the symbol read the property as usual.",
        },
        {
          id: "c",
          text: "Object spread, `{ ...obj }`",
          explanation: "No. Spread copies symbol-keyed properties too.",
        },
        {
          id: "d",
          text: "`obj[key] = 1` with the symbol as `key`",
          explanation: "No. That stores a property under the symbol.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "well-known",
      prompt: "What is a well-known symbol such as `Symbol.iterator`?",
      options: [
        {
          id: "a",
          text: "A symbol built into the language that names a method JavaScript calls for a protocol",
          explanation: "Right. for...of, for example, looks for the method named Symbol.iterator.",
        },
        {
          id: "b",
          text: "Any symbol whose description is a common word",
          explanation:
            "No. Descriptions do not matter; only the built-in values on Symbol are special.",
        },
        {
          id: "c",
          text: 'A string, `"Symbol.iterator"`',
          explanation: "No. It is a symbol value, which is why it cannot clash with string keys.",
        },
        {
          id: "d",
          text: "A symbol that shows up in JSON.stringify",
          explanation: "No. No symbol-keyed property appears in JSON.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "to-primitive-times",
      prompt:
        '`const t = { [Symbol.toPrimitive](hint) { return hint === "number" ? 10 : "ten"; } };` What is `t * 3`?',
      options: [
        {
          id: "a",
          text: "`30`",
          explanation: "Right. Multiplication asks for the number hint, so t becomes 10.",
        },
        {
          id: "b",
          text: '`"tententen"`',
          explanation: "No. * never repeats text; it needs numbers.",
        },
        {
          id: "c",
          text: "`NaN`",
          explanation: "No. That would happen if t became the text ten, but * asks for a number.",
        },
        {
          id: "d",
          text: "A TypeError",
          explanation: "No. The method returns a simple value, which is all JavaScript needs.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "symbol-iterator-name",
      prompt: 'Why does a method named `[Symbol("iterator")]` not make an object iterable?',
      options: [
        {
          id: "a",
          text: '`Symbol("iterator")` is a new symbol, not the built-in `Symbol.iterator`',
          explanation: "Right. for...of looks for one exact value, the well-known symbol.",
        },
        {
          id: "b",
          text: "Iterator methods must be generators",
          explanation:
            "No. Any method that returns an iterator works; a generator is just the shortest way.",
        },
        {
          id: "c",
          text: "Symbol keys are hidden from for...of",
          explanation: "No. for...of finds Symbol.iterator precisely because it is a symbol key.",
        },
        {
          id: "d",
          text: "The description must be written in capitals",
          explanation: "No. The description never affects what a symbol matches.",
        },
      ],
      correct: ["a"],
    },
  ],
});
