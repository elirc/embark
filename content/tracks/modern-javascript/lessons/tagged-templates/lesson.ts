import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const ESCAPE_HTML = [
  "function escapeHtml(text) {",
  "  return String(text)",
  '    .replaceAll("&", "&amp;")',
  '    .replaceAll("<", "&lt;")',
  '    .replaceAll(">", "&gt;")',
  '    .replaceAll(\'"\', "&quot;")',
  '    .replaceAll("\'", "&#39;");',
  "}",
];

const htmlTag = (escape: string, next: string) => [
  "function html(strings, ...values) {",
  "  let out = strings[0];",
  "  for (let i = 0; i < values.length; i++) {",
  `    out += ${escape}(values[i]) + strings[${next}];`,
  "  }",
  "  return out;",
  "}",
];

const DISH_TAIL = [
  "",
  'const dish = "Fish & chips <large>";',
  "const price = 9;",
  'const item = html`<li class="dish">${dish}: ${price}</li>`;',
  "console.log(item);",
];

const welcome = (line: string) =>
  js(
    ...ESCAPE_HTML,
    "",
    ...htmlTag("escapeHtml", "i + 1"),
    "",
    'const user = "<b>Sam</b>";',
    line,
    "console.log(greeting);",
  );

const UPPER_TAIL = [
  "",
  'const name = "ada";',
  'const table = "b2";',
  "const label = upper`Hi ${name}, your table is ${table}.`;",
  "console.log(label);",
];

const USD = 'const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });';

const MONEY_TAIL = [
  "",
  'const who = "Ada";',
  "const lunch = 12.5;",
  "const coffee = 3;",
  "const note = money`${who} owes ${lunch} for lunch and ${coffee} for coffee.`;",
  "console.log(note);",
];

const COUNT = js(
  "function count(strings, ...values) {",
  "  return `${strings.length} strings, ${values.length} values`;",
  "}",
  "",
  "console.log(count`a${1}b${2}c`);",
  "console.log(count`${1}${2}`);",
  "console.log(count`plain text`);",
);

export default defineLesson({
  slug: "tagged-templates",
  track: "modern-javascript",
  title: "Tagged templates",
  summary:
    "Write tag functions that receive a template's text pieces and values, build a tag that escapes HTML, and use String.raw and Intl inside tags.",
  minutes: 25,
  access: "pro",
  concepts: ["template-literals", "tagged-templates", "rest-parameters", "html-escaping", "intl"],
  glossary: ["template-literal", "tagged-template", "tag-function", "html-escaping"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-tag-functions.mdx"),
      example: {
        files: {
          "main.js": js(
            "function show(strings, ...values) {",
            '  console.log("strings:", strings);',
            '  console.log("values:", values);',
            "}",
            "",
            "function plain(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    out += values[i] + strings[i + 1];",
            "  }",
            "  return out;",
            "}",
            "",
            'const item = "tea";',
            "const qty = 3;",
            "show`Order ${qty} x ${item}!`;",
            "console.log(plain`Order ${qty} x ${item}!`);",
            "console.log(`Order ${qty} x ${item}!`);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-pieces",
        type: "predict",
        prompt:
          "The tag `count` reports how many text pieces and values it receives. Read the three calls and type the three lines the program prints.",
        mode: "console",
        starter: { "main.js": COUNT },
        solution: { "main.js": COUNT },
        answer: "3 strings, 2 values\n3 strings, 2 values\n1 strings, 0 values",
        wrongAnswer: "3 strings, 2 values\n0 strings, 2 values\n1 strings, 0 values",
        hints: [
          "Count the values first: one for each `${}`. Then remember the rule about how many strings there are.",
          'There is always one more string than values, even when a piece is the empty string `""`. See the section on tag functions and [tagged template](/reference/tagged-template).',
          "3 strings, 2 values\n_ strings, _ values\n_ strings, _ values",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "upper-tag",
        type: "code",
        prompt:
          "Write a tag function `upper` that keeps the literal text exactly as written but turns every value into capitals. With `name` set to `ada` and `table` set to `b2`, the label at the bottom becomes `Hi ADA, your table is B2.` Use `String(value).toUpperCase()` so that numbers work too.",
        mode: "console",
        starter: {
          "main.js": js("// Write the upper tag here.", "", ...UPPER_TAIL),
        },
        solution: {
          "main.js": js(
            "// Write the upper tag here.",
            "function upper(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    out += String(values[i]).toUpperCase() + strings[i + 1];",
            "  }",
            "  return out;",
            "}",
            ...UPPER_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function upper(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    out += values[i] + strings[i + 1];",
            "  }",
            "  return out.toUpperCase();",
            "}",
            ...UPPER_TAIL,
          ),
        },
        checks: [
          {
            type: "value",
            name: "label",
            expected: "Hi ADA, your table is B2.",
            message:
              "`label` should keep the typed text as it is and show the two values in capitals.",
          },
          {
            type: "call",
            fn: "upper",
            args: [["Room ", " on floor ", ""], "c", 3],
            expected: "Room C on floor 3",
            message:
              "upper should work for any template, including number values and an empty last piece.",
          },
          {
            type: "call",
            fn: "upper",
            args: [["no values here"]],
            expected: "no values here",
            message: "A template with no values should come back unchanged.",
          },
        ],
        hints: [
          "Start from the `plain` tag in the example and change only what happens to each value.",
          "Capitalise `values[i]` inside the loop, not the finished string: the literal pieces must stay as typed. See the section on tag functions and [tag function](/reference/tag-function).",
          "function upper(strings, ...values) {\n  let out = strings[0];\n  for (let i = 0; i < values.length; i++) {\n    out += String(_________).toUpperCase() + strings[_____];\n  }\n  return out;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-escaping-html.mdx"),
      example: {
        files: {
          "main.js": js(
            ...ESCAPE_HTML,
            "",
            ...htmlTag("escapeHtml", "i + 1"),
            "",
            'const dish = "Soup <today only>";',
            'const note = "Tom & Jo\'s pick";',
            'console.log(html`<p class="dish">${dish}</p>`);',
            "console.log(html`<em>${note}</em>`);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "html-tag",
        type: "blanks",
        prompt:
          'Complete the `html` tag so it escapes every value but keeps the literal markup. The item at the bottom should become `<li class="dish">Fish &amp; chips &lt;large&gt;: 9</li>`.',
        mode: "console",
        starter: {
          "main.js": js(...ESCAPE_HTML, "", ...htmlTag("{{escape}}", "{{next}}"), ...DISH_TAIL),
        },
        solution: {
          "main.js": js(...ESCAPE_HTML, "", ...htmlTag("escapeHtml", "i + 1"), ...DISH_TAIL),
        },
        blanks: [
          { id: "escape", answer: "escapeHtml" },
          { id: "next", answer: "i + 1", accept: ["1 + i"] },
        ],
        wrongExample: {
          "main.js": js(...ESCAPE_HTML, "", ...htmlTag("escapeHtml", "i"), ...DISH_TAIL),
        },
        checks: [
          {
            type: "value",
            name: "item",
            expected: '<li class="dish">Fish &amp; chips &lt;large&gt;: 9</li>',
            message: "`item` should keep the list item markup and show the dish name escaped.",
          },
          {
            type: "call",
            fn: "html",
            args: [["<b>", "</b>"], "<i>"],
            expected: "<b>&lt;i&gt;</b>",
            message:
              "html should escape the values of any template and leave its literal pieces alone.",
          },
        ],
        hints: [
          "One blank says what happens to each value. The other picks the text piece that follows value number `i`.",
          "Each value goes through `escapeHtml`. Value `i` sits between `strings[i]` and the piece after it. See the section on escaping HTML and [HTML escaping](/reference/html-escaping).",
          "out += __________(values[i]) + strings[_____];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tag-not-call",
        type: "fix",
        prompt:
          "This program should print the welcome line with the user's name escaped. Instead it prints a single `<`. The `html` tag itself is correct: the bug is in the line that uses it. Fix that line.",
        mode: "console",
        starter: { "main.js": welcome("const greeting = html(`<p>Welcome, ${user}!</p>`);") },
        solution: { "main.js": welcome("const greeting = html`<p>Welcome, ${user}!</p>`;") },
        checks: [
          {
            type: "value",
            name: "greeting",
            expected: "<p>Welcome, &lt;b&gt;Sam&lt;/b&gt;!</p>",
            message:
              "`greeting` should be the whole paragraph, with the user's name escaped inside it.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "<p>Welcome, &lt;b&gt;Sam&lt;/b&gt;!</p>",
            message: "The console should show the escaped welcome line.",
          },
        ],
        hints: [
          "Compare the line with the way `html` is used in the earlier exercise. What is different between the name and the backtick?",
          "With brackets, the template literal is built into one finished string first, and `html` receives that string instead of the pieces and values. A tag goes straight before the backtick. See the section on tag functions and [tagged template](/reference/tagged-template).",
          "const greeting = html`<p>Welcome, ${____}!</p>`;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/07-raw-and-formatting.mdx"),
      example: {
        files: {
          "main.js": js(
            "console.log(`C:\\new\\table`);",
            "console.log(String.raw`C:\\new\\table`);",
            "",
            'const pct = new Intl.NumberFormat("en-US", { style: "percent" });',
            "",
            "function percent(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    const value = values[i];",
            '    const shown = typeof value === "number" ? pct.format(value) : value;',
            "    out += shown + strings[i + 1];",
            "  }",
            "  return out;",
            "}",
            "",
            'const team = "Blue";',
            "console.log(percent`Team ${team} finished ${0.75} of the tasks.`);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "money-tag",
        type: "code",
        prompt:
          "Write a tag function `money` that shows every number value as US dollars with the `usd` formatter, and leaves every other value as it is. The note at the bottom should become `Ada owes $12.50 for lunch and $3.00 for coffee.`",
        mode: "console",
        starter: {
          "main.js": js(USD, "", "// Write the money tag here.", "", ...MONEY_TAIL),
        },
        solution: {
          "main.js": js(
            USD,
            "",
            "// Write the money tag here.",
            "function money(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    const value = values[i];",
            '    const shown = typeof value === "number" ? usd.format(value) : value;',
            "    out += shown + strings[i + 1];",
            "  }",
            "  return out;",
            "}",
            ...MONEY_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            USD,
            "",
            "function money(strings, ...values) {",
            "  let out = strings[0];",
            "  for (let i = 0; i < values.length; i++) {",
            "    const value = values[i];",
            '    const shown = typeof value === "number" ? "$" + value.toFixed(2) : value;',
            "    out += shown + strings[i + 1];",
            "  }",
            "  return out;",
            "}",
            ...MONEY_TAIL,
          ),
        },
        checks: [
          {
            type: "value",
            name: "note",
            expected: "Ada owes $12.50 for lunch and $3.00 for coffee.",
            message: "`note` should show both amounts as dollars and keep the name as it is.",
          },
          {
            type: "call",
            fn: "money",
            args: [["Total: ", ""], 1234.5],
            expected: "Total: $1,234.50",
            message: "Large amounts should be written the way the en-US formatter writes them.",
          },
          {
            type: "call",
            fn: "money",
            args: [["", " paid ", " on ", ""], "Bo", 7, "Friday"],
            expected: "Bo paid $7.00 on Friday",
            message:
              "Only number values should become dollars; text values pass through unchanged.",
          },
        ],
        hints: [
          "This is the `percent` tag from the example with a different formatter.",
          'Inside the loop, test `typeof value === "number"`, call `usd.format(value)` for numbers and keep other values as they are. See the section on String.raw and formatting, and [Intl](/reference/intl).',
          'const shown = typeof value === "______" ? usd.______(value) : value;\nout += shown + strings[_____];',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "tagged-strings-count",
      prompt: "How many items does `strings` hold for the tagged template `` tag`a${x}b${y}` ``?",
      options: [
        {
          id: "a",
          text: "3",
          explanation:
            'Right. "a", "b" and the empty string after the last value: one more than the values.',
        },
        {
          id: "b",
          text: "2",
          explanation: "No. There are two values, and always one more string than values.",
        },
        {
          id: "c",
          text: "4",
          explanation: "No. The values are not in strings; they arrive as separate arguments.",
        },
        {
          id: "d",
          text: "1",
          explanation: "No. The tag gets the text in pieces, split at every value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tagged-string-raw",
      prompt: "What does `String.raw` give for a template containing `one\\ntwo`?",
      options: [
        {
          id: "a",
          text: "One line: `one`, a backslash, `n`, `two`",
          explanation: "Right. String.raw keeps every backslash as typed.",
        },
        {
          id: "b",
          text: "Two lines, `one` and `two`",
          explanation: "No. That is what an ordinary template literal gives.",
        },
        {
          id: "c",
          text: "A SyntaxError",
          explanation: "No. A backslash is allowed; String.raw just does not interpret it.",
        },
        {
          id: "d",
          text: "`one two`, with a space",
          explanation: "No. Nothing is replaced by a space.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tagged-why-values",
      prompt: "Why does an `html` tag escape the values but not the literal pieces?",
      options: [
        {
          id: "a",
          text: "The pieces are markup the programmer wrote; the values come from data",
          explanation:
            "Right. Your own tags must stay tags, while outside text must never become markup.",
        },
        {
          id: "b",
          text: "The pieces cannot contain `<`",
          explanation: "No. They usually do: they hold the tags themselves.",
        },
        {
          id: "c",
          text: "Escaping the pieces would be slower",
          explanation: "No. It would be wrong: the page would show the tags as text.",
        },
        {
          id: "d",
          text: "JavaScript escapes the pieces automatically",
          explanation: "No. Nothing is escaped unless your code does it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tagged-brackets",
      prompt: "What goes wrong in `` html(`<p>${name}</p>`) ``, written with brackets?",
      options: [
        {
          id: "a",
          text: "The template is built into one string first, so `html` never sees the values",
          explanation:
            "Right. It becomes an ordinary call with one string argument. A tag goes straight before the backtick.",
        },
        {
          id: "b",
          text: "Nothing, it is the same as the tagged form",
          explanation:
            "No. The tag receives a single finished string instead of pieces and values.",
        },
        {
          id: "c",
          text: "It is a SyntaxError",
          explanation: "No. It is valid code, which is why the bug is easy to miss.",
        },
        {
          id: "d",
          text: "`name` is escaped twice",
          explanation: "No. It is not escaped at all, because html never gets it separately.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tagged-amp-first",
      prompt: "When escaping HTML, why must `&` be replaced before `<` and `>`?",
      options: [
        {
          id: "a",
          text: "Otherwise the `&` in every new `&lt;` is escaped again into `&amp;lt;`",
          explanation: "Right. Escaping & first means later replacements are never touched again.",
        },
        {
          id: "b",
          text: "The order does not matter",
          explanation: "It does. Entities start with &, so replacing & last breaks them.",
        },
        {
          id: "c",
          text: "`&` is the most common character",
          explanation: "No. The reason is that entities themselves contain &.",
        },
        {
          id: "d",
          text: "`replaceAll` only works on the first call in a chain",
          explanation:
            "No. Every replaceAll in the chain runs; the problem is what & does to entities.",
        },
      ],
      correct: ["a"],
    },
  ],
});
