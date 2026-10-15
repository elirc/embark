import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

// --- averageScore -------------------------------------------------------------

const AVERAGE_TAIL = ["", "console.log(averageScore([4, 8, 9]));"];

const average = (itemCheck: string) =>
  js(
    "function averageScore(scores) {",
    "  if (!Array.isArray(scores)) {",
    "    throw new TypeError(`scores must be an array, but got ${typeof scores}`);",
    "  }",
    "  if (scores.length === 0) {",
    '    throw new RangeError("scores must contain at least one score");',
    "  }",
    "  for (let i = 0; i < scores.length; i += 1) {",
    `    if (${itemCheck}) {`,
    "      throw new TypeError(`the score at index ${i} is not a number`);",
    "    }",
    "  }",
    "  let total = 0;",
    "  for (const score of scores) {",
    "    total += score;",
    "  }",
    "  return total / scores.length;",
    "}",
    ...AVERAGE_TAIL,
  );

// --- repeatWord (blanks) --------------------------------------------------------

const repeat = (fallback: string, type: string, check: string, error: string) =>
  js(
    `function repeatWord(word, times = ${fallback}) {`,
    `  if (typeof word !== "${type}") {`,
    "    throw new TypeError(`repeatWord needs text, but got ${typeof word}`);",
    "  }",
    `  if (!Number.${check}(times) || times < 1) {`,
    `    throw new ${error}(\`times must be a whole number of at least 1, but got \${times}\`);`,
    "  }",
    "  return `${word} `.repeat(times).trim();",
    "}",
    "",
    'console.log(repeatWord("go"));',
    'console.log(repeatWord("hip", 3));',
  );

// --- splitBill (fix) ------------------------------------------------------------

const split = (guard: string) =>
  js(
    "function splitBill(total, people) {",
    `  if (${guard}) {`,
    "    throw new TypeError(`splitBill needs two numbers, but got ${total} and ${people}`);",
    "  }",
    "  if (people < 1) {",
    "    throw new RangeError(`people must be at least 1, but got ${people}`);",
    "  }",
    "  return Math.round((total / people) * 100) / 100;",
    "}",
    "",
    "// The number of people came from a form, where someone typed a word.",
    'const fromForm = Number("three");',
    "",
    "console.log(splitBill(60, 4));",
    "try {",
    "  console.log(splitBill(60, fromForm));",
    "} catch (error) {",
    "  console.log(`${error.name}: ${error.message}`);",
    "}",
  );

// --- ticket form (dom) ----------------------------------------------------------

const TICKET_PAGE = js(
  "<!doctype html>",
  '<html lang="en">',
  "  <head>",
  '    <meta charset="utf-8" />',
  "    <title>Concert tickets</title>",
  "    <style>",
  "      body { font-family: system-ui, sans-serif; margin: 20px; }",
  "      input, button { font: inherit; padding: 4px 8px; }",
  "      #error { color: #b42318; }",
  "    </style>",
  "  </head>",
  "  <body>",
  '    <form id="order">',
  '      <label for="tickets">Tickets (1 to 8)</label>',
  '      <input id="tickets" type="number" min="1" max="8" />',
  "      <button>Buy</button>",
  "    </form>",
  '    <p id="error"></p>',
  '    <p id="total"></p>',
  '    <script src="main.js"></script>',
  "  </body>",
  "</html>",
);

const ticketScript = (body: string[]) =>
  js(
    "const PRICE = 12;",
    "const MAX_TICKETS = 8;",
    'const form = document.querySelector("#order");',
    'const input = document.querySelector("#tickets");',
    'const error = document.querySelector("#error");',
    'const total = document.querySelector("#total");',
    "",
    "// The boundary: turn the box's text into a whole number of tickets, or throw.",
    "function readTickets(text) {",
    ...body.map((line) => `  ${line}`),
    "}",
    "",
    'form.addEventListener("submit", (event) => {',
    "  event.preventDefault();",
    "  try {",
    "    const tickets = readTickets(input.value);",
    '    error.textContent = "";',
    "    total.textContent = `Total: ${tickets * PRICE}`;",
    "  } catch (problem) {",
    '    total.textContent = "";',
    "    error.textContent = problem.message;",
    "  }",
    "});",
  );

const TICKET_EMPTY = [
  "const trimmed = text.trim();",
  'if (trimmed === "") {',
  '  throw new TypeError("Enter a number of tickets.");',
  "}",
  "const tickets = Number(trimmed);",
  "if (!Number.isInteger(tickets)) {",
  '  throw new TypeError("Use a whole number, such as 2.");',
  "}",
];

const TICKET_RANGE = [
  "if (tickets < 1 || tickets > MAX_TICKETS) {",
  "  throw new RangeError(`Choose from 1 to ${MAX_TICKETS} tickets.`);",
  "}",
];

const buy = (value: string) => [
  { type: "input" as const, selector: "#tickets", value },
  { type: "submit" as const, selector: "#order" },
];

const DESCRIBE = js(
  "function describe(value) {",
  '  return [typeof value, Number.isFinite(value), Array.isArray(value)].join(" | ");',
  "}",
  "",
  "console.log(describe(42));",
  "console.log(describe(NaN));",
  'console.log(describe("42"));',
  "console.log(describe([4, 2]));",
  "console.log(describe(null));",
);

const DEFAULTS = js(
  "function pageSize(options = {}) {",
  "  return options.size ?? 10;",
  "}",
  "",
  'function greet(name = "friend") {',
  "  return `Hi, ${name}`;",
  "}",
  "",
  "console.log(pageSize());",
  "console.log(pageSize({ size: 0 }));",
  "console.log(greet());",
  "console.log(greet(null));",
  'console.log(Number.isFinite("7"));',
);

export default defineLesson({
  slug: "validation-and-defensive-code",
  track: "debugging-and-testing",
  title: "Validation and defensive code",
  summary:
    "Check data where it enters your program, test types with typeof, Number.isFinite and Array.isArray, throw TypeError and RangeError with helpful messages, and choose between a default and failing fast.",
  minutes: 30,
  access: "pro",
  concepts: [
    "validation",
    "defensive-code",
    "errors",
    "guard-clauses",
    "default-parameters",
    "forms",
  ],
  glossary: ["trust-boundary", "defensive-code", "guard-clause", "fail-fast"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-check-at-the-boundary.mdx"),
      example: { files: { "main.js": DESCRIBE }, mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "average-score",
        type: "code",
        prompt:
          "`averageScore(scores)` sits at a boundary: other people's code calls it. Before it adds anything up, make it throw: a `TypeError` if `scores` is not an array; a `RangeError` if the array is empty; and a `TypeError` if any item is not a real number (strings, `NaN` and `Infinity` all count as bad). The last message must include the position of the bad item, as in `the score at index 1 is not a number`. Good input still returns the average.",
        mode: "console",
        starter: {
          "main.js": js(
            "function averageScore(scores) {",
            "  // Add your checks here.",
            "  let total = 0;",
            "  for (const score of scores) {",
            "    total += score;",
            "  }",
            "  return total / scores.length;",
            "}",
            ...AVERAGE_TAIL,
          ),
        },
        solution: { "main.js": average("!Number.isFinite(scores[i])") },
        wrongExample: { "main.js": average('typeof scores[i] !== "number"') },
        checks: [
          {
            type: "call",
            fn: "averageScore",
            args: [[4, 8, 9]],
            expected: 7,
            message: "A list of good scores should still give their average.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: ["4, 8, 9"],
            throws: { name: "TypeError" },
            message: "Scores passed as text instead of an array should throw a TypeError.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: [[]],
            throws: { name: "RangeError" },
            message: "An empty array has no average, so it should throw a RangeError.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: [[4, "8", 9]],
            throws: { name: "TypeError" },
            message: "A score written as text should throw a TypeError.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: [[4, "8", 9]],
            throws: { messageIncludes: "index 1" },
            message: "The message should say the index of the bad score.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: [[4, NaN]],
            throws: { name: "TypeError" },
            message: "NaN is not a real score, even though typeof calls it a number.",
          },
          {
            type: "call",
            fn: "averageScore",
            args: [[Infinity, 3]],
            throws: { name: "TypeError" },
            message: "Infinity is not a real score either.",
          },
        ],
        hints: [
          "Write three guards at the top, in the order of the task: the array check, the empty check, then a loop over the items.",
          "`Array.isArray` tells arrays apart, and `Number.isFinite` is false for strings, `NaN` and `Infinity`. A `for` loop with an index `i` gives you the position for the message. See the section on checking at the boundary and [trust boundary](/reference/trust-boundary).",
          'if (!Array._______(scores)) {\n  throw new TypeError(`scores must be an array, but got ${typeof scores}`);\n}\nif (scores.length === 0) {\n  throw new __________("scores must contain at least one score");\n}\nfor (let i = 0; i < scores.length; i += 1) {\n  if (!Number.________(scores[i])) {\n    throw new TypeError(`the score at index ${_} is not a number`);\n  }\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-guards-defaults-failing-fast.mdx"),
      example: {
        files: {
          "main.js": js(
            'function formatWeight(grams, unit = "g") {',
            "  if (!Number.isFinite(grams)) {",
            "    throw new TypeError(`grams must be a number, but got ${JSON.stringify(grams)}`);",
            "  }",
            '  if (unit === "kg") {',
            "    return `${(grams / 1000).toFixed(2)} kg`;",
            "  }",
            "  return `${grams} g`;",
            "}",
            "",
            "console.log(formatWeight(1250));",
            'console.log(formatWeight(1250, "kg"));',
            "try {",
            '  formatWeight("heavy");',
            "} catch (error) {",
            "  console.log(`${error.name}: ${error.message}`);",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "defaults-predict",
        type: "predict",
        prompt:
          "Default parameters and `??` only step in for some missing values. Read the program and type the five lines it prints.",
        mode: "console",
        starter: { "main.js": DEFAULTS },
        solution: { "main.js": DEFAULTS },
        answer: "10\n0\nHi, friend\nHi, null\nfalse",
        wrongAnswer: "10\n10\nHi, friend\nHi, friend\ntrue",
        hints: [
          "Take the calls one by one. For each, ask: is the value that arrives `undefined`, `null`, or something else?",
          "A default parameter replaces only `undefined`. `??` replaces `undefined` and `null`, but keeps `0`. `Number.isFinite` never converts a string. See the section on guards, defaults and failing fast and [nullish coalescing](/reference/nullish-coalescing).",
          "10\n_\nHi, friend\nHi, ____\n_____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "repeat-word-guards",
        type: "blanks",
        prompt:
          "`repeatWord(word, times)` repeats a word with spaces between. `times` is optional and should default to `2`; `word` is required. Fill in the blanks: the default, the type the first guard expects, the `Number` check that only accepts whole numbers, and the error type for a number that is out of range.",
        mode: "console",
        starter: { "main.js": repeat("{{fallback}}", "{{type}}", "{{check}}", "{{error}}") },
        solution: { "main.js": repeat("2", "string", "isInteger", "RangeError") },
        blanks: [
          { id: "fallback", answer: "2" },
          { id: "type", answer: "string" },
          { id: "check", answer: "isInteger", accept: ["isSafeInteger"] },
          { id: "error", answer: "RangeError" },
        ],
        wrongExample: { "main.js": repeat("2", "string", "isFinite", "RangeError") },
        checks: [
          {
            type: "call",
            fn: "repeatWord",
            args: ["go"],
            expected: "go go",
            message: "Without a second argument, the word should appear twice.",
          },
          {
            type: "call",
            fn: "repeatWord",
            args: ["hip", 3],
            expected: "hip hip hip",
            message: "repeatWord should repeat the word the number of times given.",
          },
          {
            type: "call",
            fn: "repeatWord",
            args: [5, 2],
            throws: { name: "TypeError" },
            message: "A word that is not text should throw a TypeError.",
          },
          {
            type: "call",
            fn: "repeatWord",
            args: ["go", 0],
            throws: { name: "RangeError" },
            message: "Repeating 0 times should throw a RangeError.",
          },
          {
            type: "call",
            fn: "repeatWord",
            args: ["go", 1.5],
            throws: { name: "RangeError" },
            message: "A number of times with a fraction should throw a RangeError too.",
          },
        ],
        hints: [
          "The prompt names all four answers: a number, a type name, a `Number` method and an error class.",
          '`typeof` gives names such as `"string"`. `Number.isInteger` is false for `1.5` and `NaN`; `Number.isFinite` is true for `1.5`. A right-type, wrong-size value calls for a RangeError. See the section on guards, defaults and failing fast and [guard clause](/reference/guard-clause).',
          'function repeatWord(word, times = _) {\n  if (typeof word !== "______") { ... }\n  if (!Number.isI______(times) || times < 1) {\n    throw new R_________(...);\n  }',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "nan-slips-through",
        type: "fix",
        prompt:
          '`splitBill` has a guard, but the number of people came from a form where someone typed `three`. `Number("three")` is `NaN`, the guard lets it through, and the bill comes out as `NaN`. Fix the guard so that `NaN` and `Infinity` throw the TypeError for either argument. The second line of output should then be the error, not `NaN`.',
        mode: "console",
        starter: {
          "main.js": split('typeof total !== "number" || typeof people !== "number"'),
        },
        solution: {
          "main.js": split("!Number.isFinite(total) || !Number.isFinite(people)"),
        },
        checks: [
          {
            type: "call",
            fn: "splitBill",
            args: [60, NaN],
            throws: { name: "TypeError" },
            message: "NaN people should throw a TypeError instead of returning NaN.",
          },
          {
            type: "call",
            fn: "splitBill",
            args: [NaN, 3],
            throws: { name: "TypeError" },
            message: "A total of NaN should throw a TypeError too.",
          },
          {
            type: "call",
            fn: "splitBill",
            args: [60, Infinity],
            throws: { name: "TypeError" },
            message: "Infinity is not a number of people, so it should throw a TypeError.",
          },
          {
            type: "call",
            fn: "splitBill",
            args: ["60", 3],
            throws: { name: "TypeError" },
            message: "A total written as text should still throw a TypeError.",
          },
          {
            type: "call",
            fn: "splitBill",
            args: [60, 4],
            expected: 15,
            message: "A good bill should still be split evenly.",
          },
          {
            type: "call",
            fn: "splitBill",
            args: [60, 0],
            throws: { name: "RangeError" },
            message: "0 people should still throw the RangeError.",
          },
        ],
        hints: [
          "Run it. What does `typeof NaN` give, and so what does the guard decide?",
          "`typeof` only asks about the kind of value, and `NaN` is a number kind. `Number.isFinite` asks whether it is a real number, and is false for strings too. See the section on checking at the boundary and [NaN](/reference/nan).",
          "if (!Number.________(total) || !Number.________(people)) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ticket-form",
        type: "code",
        prompt:
          "The ticket box has `min` and `max`, but that does not make its value safe: it is a string, it can be empty, and a changed page could send anything. Finish `readTickets(text)`, the boundary between the form and the rest of the code. Trim the text. If it is empty, throw a `TypeError` with `Enter a number of tickets.` If it is not a whole number, throw a `TypeError` with `Use a whole number, such as 2.` If it is below 1 or above `MAX_TICKETS`, throw a `RangeError` with `Choose from 1 to 8 tickets.` Otherwise return the number. The submit handler already shows the message or the total.",
        mode: "dom",
        starter: { "index.html": TICKET_PAGE, "main.js": ticketScript(["return Number(text);"]) },
        solution: {
          "index.html": TICKET_PAGE,
          "main.js": ticketScript([...TICKET_EMPTY, ...TICKET_RANGE, "return tickets;"]),
        },
        wrongExample: {
          "index.html": TICKET_PAGE,
          "main.js": ticketScript([...TICKET_EMPTY, "return tickets;"]),
        },
        checks: [
          {
            type: "dom",
            selector: "#total",
            text: "Total: 36",
            events: buy("3"),
            message: "Buying 3 tickets should show the total for 3.",
          },
          {
            type: "dom",
            selector: "#error",
            text: "Enter a number of tickets.",
            events: buy(""),
            message: "Sending an empty box should show the message asking for a number.",
          },
          {
            type: "dom",
            selector: "#error",
            text: "Use a whole number, such as 2.",
            events: buy("2.5"),
            message: "A number with a fraction should show the whole-number message.",
          },
          {
            type: "dom",
            selector: "#error",
            text: "Choose from 1 to 8 tickets.",
            events: buy("12"),
            message: "More than 8 tickets should show the range message, whatever the box allows.",
          },
          {
            type: "dom",
            selector: "#error",
            text: "Choose from 1 to 8 tickets.",
            events: buy("0"),
            message: "0 tickets should show the range message too.",
          },
          {
            type: "dom",
            selector: "#total",
            text: "",
            events: buy("12"),
            message: "When the number is refused, no total should be shown.",
          },
        ],
        hints: [
          "Go from the most basic problem to the most specific: empty, then not a whole number, then out of range. Each guard throws; the last line returns.",
          "A form value is always a string, so convert it with `Number` after trimming. `Number.isInteger` rejects fractions and `NaN`. The handler shows `problem.message`, so the message text is what the person reads. See the section on guards, defaults and failing fast and [validation](/reference/validation).",
          'const trimmed = text.____();\nif (trimmed === "") {\n  throw new TypeError("Enter a number of tickets.");\n}\nconst tickets = ______(trimmed);\nif (!Number._________(tickets)) {\n  throw new TypeError("Use a whole number, such as 2.");\n}\nif (tickets < 1 || tickets > ___________) {\n  throw new RangeError(`Choose from 1 to ${MAX_TICKETS} tickets.`);\n}\nreturn tickets;',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "defensive-isfinite",
      prompt: "Which check is true only for a real number such as `7` or `-2.5`?",
      options: [
        {
          id: "a",
          text: "`Number.isFinite(value)`",
          explanation: 'Right. It is false for NaN, Infinity and strings such as "7".',
        },
        {
          id: "b",
          text: '`typeof value === "number"`',
          explanation: "No. NaN and Infinity are also of type number, so they get through.",
        },
        {
          id: "c",
          text: "`value !== NaN`",
          explanation: "No. NaN is not equal to anything, itself included, so this is always true.",
        },
        {
          id: "d",
          text: "`Boolean(value)`",
          explanation: "No. It is true for most strings and false for the real number 0.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "defensive-array",
      prompt: "What does `typeof [1, 2, 3]` give?",
      options: [
        {
          id: "a",
          text: '`"object"`',
          explanation: "Right. That is why you use `Array.isArray` to recognise arrays.",
        },
        {
          id: "b",
          text: '`"array"`',
          explanation: "No. typeof has no separate answer for arrays.",
        },
        {
          id: "c",
          text: '`"list"`',
          explanation: "No. JavaScript has no list type.",
        },
        {
          id: "d",
          text: '`"number"`',
          explanation: "No. typeof describes the array itself, not the items inside it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "defensive-error-type",
      prompt: "`setVolume(150)` only accepts numbers from 0 to 100. Which error fits best?",
      options: [
        {
          id: "a",
          text: "A RangeError with a message such as `volume must be from 0 to 100, but got 150`",
          explanation:
            "Right. The value is the right type but outside the allowed range, and the message says what to fix.",
        },
        {
          id: "b",
          text: "A TypeError with the message `Invalid`",
          explanation: "No. 150 is the right type, and `Invalid` does not say what is wrong.",
        },
        {
          id: "c",
          text: "No error: quietly use 100 instead",
          explanation:
            "No. Quietly changing a value can hide a bug in the caller. Fail fast unless clamping is a documented rule.",
        },
        {
          id: "d",
          text: "A SyntaxError",
          explanation: "No. The code is written correctly; the value is the problem.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "defensive-default-or-fail",
      prompt: "Which missing value is best handled with a default instead of an error?",
      options: [
        {
          id: "a",
          text: "The number of results per page in a search",
          explanation:
            "Right. It is an optional setting with an obvious, harmless answer such as 10.",
        },
        {
          id: "b",
          text: "The amount of money to transfer",
          explanation: "No. There is no safe guess for money. Fail fast with a clear error.",
        },
        {
          id: "c",
          text: "The id of the customer placing an order",
          explanation: "No. Guessing a customer would be worse than stopping.",
        },
        {
          id: "d",
          text: "The quantity of an item in an order",
          explanation: "No. A guessed quantity changes the bill. Ask for it or throw.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "defensive-form-rules",
      prompt:
        'An input has `type="number" min="1" max="8"`. Why should your code still check the value?',
      options: [
        {
          id: "a",
          text: "Its value is a string, it can be empty, and the page or the request can be changed",
          explanation:
            "Right. The browser's rules help the person typing; your own checks are the real gate.",
        },
        {
          id: "b",
          text: "It should not: the browser makes sure the value is from 1 to 8",
          explanation: 'No. The rules can be removed or bypassed, and an empty box still sends "".',
        },
        {
          id: "c",
          text: "Because min and max only work in some fonts",
          explanation: "No. Fonts have nothing to do with it.",
        },
        {
          id: "d",
          text: 'Because `type="number"` returns a number with decimals',
          explanation: "No. The value property is always a string, whatever the type.",
        },
      ],
      correct: ["a"],
    },
  ],
});
