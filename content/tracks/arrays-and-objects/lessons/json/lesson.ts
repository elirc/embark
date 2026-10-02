import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const SETTINGS_HEAD = [
  'const settings = { theme: "dark", volume: 7, shortcuts: ["k", "j"] };',
  "// Declare saved here.",
];

const pretty = (method: string, indent: string) =>
  js(
    'const recipe = { title: "Flatbread", serves: 4, steps: ["mix", "rest", "bake"] };',
    `const pretty = JSON.${method}(recipe, null, ${indent});`,
    "console.log(pretty);",
  );

const PRETTY_OUTPUT = [
  "{",
  '  "title": "Flatbread",',
  '  "serves": 4,',
  '  "steps": [',
  '    "mix",',
  '    "rest",',
  '    "bake"',
  "  ]",
  "}",
].join("\n");

const PARSE_ERROR = js(
  "const text = \"{'title': 'Kite'}\";",
  'console.log("Reading the kite...");',
  "const kite = JSON.parse(text);",
  "console.log(kite.title);",
);

const PARSE_ERROR_OUTPUT =
  "Reading the kite...\nSyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)";

const bird = (text: string) =>
  js(
    `const text = '${text}';`,
    "const bird = JSON.parse(text);",
    "console.log(`${bird.name} flies at ${bird.speed}`);",
  );

const REPLY = [
  'import { render } from "hoist/card";',
  "",
  "const reply =",
  '  \'{"title":"Desk lamp","price":24,"stock":{"shop":3,"warehouse":17},"colors":["black","white"]}\';',
  "",
  "// Declare product, then card.",
];

const productCard = (productLine: string) =>
  js(
    ...REPLY,
    productLine,
    "const card = {",
    "  title: product.title,",
    "  colors: product.colors,",
    "  inStock: product.stock.shop + product.stock.warehouse,",
    "};",
    "",
    "render(card);",
  );

export default defineLesson({
  slug: "json",
  track: "arrays-and-objects",
  title: "JSON",
  summary:
    "Turn objects into JSON text to save or send them, read JSON back into objects, print it neatly, and know what JSON cannot hold.",
  minutes: 25,
  access: "pro",
  concepts: ["json", "serialization", "parsing", "objects", "syntax-errors"],
  glossary: ["json", "serialization"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-json-text.mdx"),
      example: {
        files: {
          "main.js": js(
            'const kite = { title: "Kite", colors: ["red", "gold"], flown: true };',
            "const text = JSON.stringify(kite);",
            "console.log(text);",
            "console.log(typeof text);",
            "console.log(JSON.stringify(kite, null, 2));",
            "",
            "const odd = {",
            "  note: undefined,",
            "  describe() {",
            '    return "odd";',
            "  },",
            "  score: NaN,",
            '  made: new Date("2025-01-06T09:00:00Z"),',
            '  parts: new Set(["bolt"]),',
            "  list: [undefined, 1],",
            "};",
            "console.log(JSON.stringify(odd));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "save-settings",
        type: "code",
        prompt:
          'Declare `saved`: the JSON text for `settings`, made with `JSON.stringify`. Then print it. The console should show `{"theme":"dark","volume":7,"shortcuts":["k","j"]}`.',
        mode: "console",
        starter: { "main.js": js(...SETTINGS_HEAD, "", "") },
        solution: {
          "main.js": js(
            ...SETTINGS_HEAD,
            "const saved = JSON.stringify(settings);",
            "console.log(saved);",
          ),
        },
        wrongExample: {
          "main.js": js(...SETTINGS_HEAD, "const saved = settings;", "console.log(saved);"),
        },
        checks: [
          {
            type: "value",
            name: "saved",
            expected: '{"theme":"dark","volume":7,"shortcuts":["k","j"]}',
            message: "saved should be the settings as JSON text: a string, not the object itself.",
          },
          {
            type: "output",
            mode: "equals",
            expected: '{"theme":"dark","volume":7,"shortcuts":["k","j"]}',
            message: "The console should show the JSON text on one line.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "stringify", object: "JSON" },
            message: "Make the text with JSON.stringify, so it stays right when settings change.",
          },
        ],
        hints: [
          "One built-in method turns any object into JSON text. It belongs to `JSON`.",
          "`JSON.stringify(value)` gives back a string. Store it in `saved`, then pass `saved` to `console.log`. See the section on JSON text and [serialization](/reference/serialization).",
          "const saved = JSON._________(settings);\nconsole.log(_____);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pretty-recipe",
        type: "blanks",
        prompt:
          "Fill in the blanks so the program prints the recipe as pretty JSON: every property on its own line, each level pushed in by two spaces.",
        mode: "console",
        starter: { "main.js": pretty("{{method}}", "{{indent}}") },
        solution: { "main.js": pretty("stringify", "2") },
        blanks: [
          { id: "method", answer: "stringify" },
          { id: "indent", answer: "2" },
        ],
        wrongExample: { "main.js": pretty("stringify", "4") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: PRETTY_OUTPUT,
            message:
              "The console should show the recipe as JSON with one property per line and two spaces per level.",
          },
        ],
        hints: [
          "The method is the one that turns a value into text. The last argument sets how far each level is pushed in.",
          "`JSON.stringify(value, null, n)` indents each level by `n` spaces. See the section on JSON text and [JSON](/reference/json).",
          "const pretty = JSON._________(recipe, null, _);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "what-survives",
        type: "choice",
        prompt:
          'The program saves an `item` with `const text = JSON.stringify(item);` and later reads it with `const back = JSON.parse(text);`. The item was `{ name: "Lamp", price: 12.5, tags: ["desk", "led"], sold: false, describe() { ... }, made: new Date(...), parts: new Set(["bulb"]) }`.',
        question: {
          id: "json-what-survives",
          prompt:
            "Which properties come back in `back` exactly as they were in `item`? Choose every one.",
          multi: true,
          options: [
            {
              id: "a",
              text: '`name: "Lamp"`',
              explanation:
                "Survives. Strings are written with double quotes and read back unchanged.",
            },
            {
              id: "b",
              text: "`price: 12.5`",
              explanation: "Survives. Numbers, including decimals, go through JSON unchanged.",
            },
            {
              id: "c",
              text: '`tags: ["desk", "led"]`',
              explanation:
                "Survives. An array of strings comes back as a new array with the same items.",
            },
            {
              id: "d",
              text: "`sold: false`",
              explanation: "Survives. true and false are JSON values too.",
            },
            {
              id: "e",
              text: "`describe() { ... }`",
              explanation: "Lost. JSON has no functions, so stringify leaves the method out.",
            },
            {
              id: "f",
              text: "`made: new Date(...)`",
              explanation:
                "Changed. The Date is written as a string and parse gives back that string, not a Date.",
            },
            {
              id: "g",
              text: '`parts: new Set(["bulb"])`',
              explanation: "Changed. A Set becomes an empty object {}, so the bulb is lost.",
            },
          ],
          correct: ["a", "b", "c", "d"],
        },
        hints: [
          "Check each value against the short list of types JSON knows.",
          "JSON holds strings, numbers, booleans, null, arrays and objects. Functions are left out, Dates become strings, and Maps and Sets become empty objects. See the table in the section on JSON text and [JSON](/reference/json).",
          "Four of the seven survive: the ones that are text, numbers, true or false, or an array of those.",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-reading-json.mdx"),
      example: {
        files: {
          "main.js": js(
            'const saved = \'{"title":"Kite","colors":["red","gold"],"flown":true}\';',
            "const kite = JSON.parse(saved);",
            "console.log(kite.colors[1]);",
            "",
            "const copy = JSON.parse(JSON.stringify(kite));",
            'copy.colors.push("blue");',
            "console.log(kite.colors, copy.colors);",
            "console.log(copy === kite);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parse-error",
        type: "predict",
        prompt:
          "The JSON text in this program uses single quotes. Choose what the program prints when it runs in Hoist (Chrome's wording). Then run it to check.",
        mode: "console",
        starter: { "main.js": PARSE_ERROR },
        solution: { "main.js": PARSE_ERROR },
        answer: PARSE_ERROR_OUTPUT,
        answerMode: "choose",
        options: [
          "Reading the kite...\nKite",
          PARSE_ERROR_OUTPUT,
          "Reading the kite...\nundefined",
          "SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
        ],
        wrongAnswer: "Reading the kite...\nKite",
        hints: [
          "Is `{'title': 'Kite'}` valid JSON? And which lines run before `JSON.parse`?",
          "JSON needs double quotes, so `JSON.parse` stops the program with a SyntaxError. Lines before it have already printed; lines after it never run. See the section on reading JSON and [JSON](/reference/json).",
          "Reading the kite...\nSyntaxError: Expected property name or '}' in JSON at position _ (line 1 column _)",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bird-json",
        type: "fix",
        prompt:
          "This program should print `Lark flies at 4`, but it stops with `SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)`. The JSON text has two mistakes. Fix the text, not the code that reads it.",
        mode: "console",
        starter: { "main.js": bird('{name: "Lark", "speed": 4,}') },
        solution: { "main.js": bird('{"name": "Lark", "speed": 4}') },
        wrongExample: { "main.js": bird('{"name": "Lark", "speed": 4,}') },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Lark flies at 4",
            message: "The console should show the bird's name and speed read from the JSON.",
          },
          {
            type: "value",
            name: "bird.speed",
            expected: 4,
            message: "bird should be the object parsed from the text, with its speed as a number.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "parse", object: "JSON" },
            message: "Keep reading the bird with JSON.parse; fix the text it reads.",
          },
        ],
        hints: [
          "Position 1 is the second character of the text. After you fix that, run again: the next error points at the second mistake.",
          "In JSON every key needs double quotes, and there is no comma after the last property. See the section on reading JSON and [JSON](/reference/json).",
          'const text = \'{"____": "Lark", "speed": 4_}\';',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "product-card",
        type: "code",
        prompt:
          "A shop's server sent this product as JSON text in `reply`. Declare `product` by parsing `reply`. Then declare `card`: an object with `title`, `colors`, and `inStock`, the shop count plus the warehouse count from `product.stock`. The last line draws the card.",
        mode: "canvas",
        starter: { "main.js": js(...REPLY, "", "", "render(card);") },
        solution: { "main.js": productCard("const product = JSON.parse(reply);") },
        wrongExample: { "main.js": productCard("const product = reply;") },
        checks: [
          {
            type: "value",
            name: "product.stock.warehouse",
            expected: 17,
            message: "product should be the object read from reply, with its nested stock numbers.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Desk lamp", colors: ["black", "white"] }],
            message: "The card should show the lamp's title and its list of colors.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ inStock: 20 }],
            message:
              "The card should show how many lamps there are in the shop and warehouse together.",
          },
        ],
        hints: [
          "`reply` is only text. Turn it into an object first; then build the card from that object.",
          "`JSON.parse(reply)` gives back the product object. Its stock is a nested object, so the counts are `product.stock.shop` and `product.stock.warehouse`. See the section on reading JSON and [JSON](/reference/json).",
          "const product = JSON._____(reply);\nconst card = {\n  title: product._____,\n  colors: product.______,\n  inStock: product.stock.____ + product.stock._________,\n};",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "json-valid-text",
      prompt: "Which of these is valid JSON?",
      options: [
        {
          id: "a",
          text: '`{"size": 3}`',
          explanation: "Right. The key has double quotes and there is no extra comma.",
        },
        {
          id: "b",
          text: "`{'size': 3}`",
          explanation: "No. JSON allows only double quotes, for keys and strings alike.",
        },
        {
          id: "c",
          text: "`{size: 3}`",
          explanation: "No. Every key in JSON needs double quotes.",
        },
        {
          id: "d",
          text: '`{"size": 3,}`',
          explanation: "No. JSON allows no comma after the last property.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "json-stringify-type",
      prompt: "What is `typeof JSON.stringify({ a: 1 })`?",
      options: [
        {
          id: "a",
          text: '`"string"`',
          explanation: "Right. stringify always gives back text.",
        },
        {
          id: "b",
          text: '`"object"`',
          explanation: "No. The input is an object; the result is JSON text, a string.",
        },
        {
          id: "c",
          text: '`"json"`',
          explanation: "No. There is no json type. JSON text is an ordinary string.",
        },
        {
          id: "d",
          text: '`"number"`',
          explanation: 'No. Even JSON.stringify(5) gives the text "5".',
        },
      ],
      correct: ["a"],
    },
    {
      id: "json-undefined-dropped",
      prompt: "What does `JSON.stringify({ a: undefined, b: 2 })` give?",
      options: [
        {
          id: "a",
          text: '`{"b":2}`',
          explanation: "Right. JSON has no undefined, so that property is left out.",
        },
        {
          id: "b",
          text: '`{"a":undefined,"b":2}`',
          explanation: "No. undefined is not a JSON value, so it cannot appear in the text.",
        },
        {
          id: "c",
          text: '`{"a":null,"b":2}`',
          explanation:
            "No. undefined becomes null only inside arrays; object properties are dropped.",
        },
        {
          id: "d",
          text: "A TypeError",
          explanation: "No. stringify quietly leaves the property out.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "json-indent-argument",
      prompt: "In `JSON.stringify(data, null, 2)`, what does the `2` do?",
      options: [
        {
          id: "a",
          text: "Pushes each level in by two spaces, one property per line",
          explanation: "Right. The third argument is the indent for pretty-printed JSON.",
        },
        {
          id: "b",
          text: "Keeps only the first two properties",
          explanation: "No. Every property is written; only the layout changes.",
        },
        {
          id: "c",
          text: "Rounds numbers to two decimal places",
          explanation: "No. Numbers are written as they are.",
        },
        {
          id: "d",
          text: "Writes the text twice",
          explanation: "No. It sets the indent, nothing more.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "json-date-round-trip",
      prompt:
        "After `JSON.parse(JSON.stringify(event))`, what is the copy's `when` property if `event.when` was a Date?",
      options: [
        {
          id: "a",
          text: "A string with the date in it",
          explanation:
            "Right. stringify writes a Date as text, and parse has no way to know it was a Date.",
        },
        {
          id: "b",
          text: "A Date, the same as before",
          explanation:
            "No. JSON has no Date type, so it comes back as a string. structuredClone would keep the Date.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. Dates are not dropped like functions; they turn into text.",
        },
        {
          id: "d",
          text: "An empty object",
          explanation: "No. That is what happens to a Map or a Set.",
        },
      ],
      correct: ["a"],
    },
  ],
});
