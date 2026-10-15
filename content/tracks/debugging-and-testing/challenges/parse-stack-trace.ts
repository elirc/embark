import { defineChallenge } from "@/lib/content/define";

const SIMPLE = `TypeError: Cannot read properties of undefined (reading 'price')
    at lineTotal (cart.js:12:18)
    at cartTotal (cart.js:20:22)
    at main.js:5:13`;

const WITH_BUILT_IN = `RangeError: Quantity must be 1 or more
    at checkQty (rules.js:3:11)
    at Array.forEach (<anonymous>)
    at validate (rules.js:9:9)`;

export default defineChallenge({
  id: "parse-stack-trace",
  track: "debugging-and-testing",
  title: "Read a stack trace with code",
  difficulty: "medium",
  access: "pro",
  concepts: ["stack-traces", "string-parsing", "regular-expressions"],
  statement: `A **stack trace** is the list of function calls that were running when an error was thrown, newest first. A bug report tool wants it as data. Write \`parseStack(text)\` that turns a trace like this one:

\`\`\`text
TypeError: Cannot read properties of undefined (reading 'price')
    at lineTotal (cart.js:12:18)
    at cartTotal (cart.js:20:22)
    at main.js:5:13
\`\`\`

into an object:

\`\`\`js
{
  name: "TypeError",
  message: "Cannot read properties of undefined (reading 'price')",
  frames: [
    { fn: "lineTotal", file: "cart.js", line: 12, col: 18 },
    { fn: "cartTotal", file: "cart.js", line: 20, col: 22 },
    { fn: "(anonymous)", file: "main.js", line: 5, col: 13 },
  ],
}
\`\`\`

The rules:

- The first line is the error's name, a colon and a space, then the message. The message may contain more colons. If the line has no \`": "\` at all, the whole line is the name and the message is \`""\`.
- Every other line starts with spaces and \`at \`. It is either \`at <function> (<file>:<line>:<col>)\` or, for code that is not inside a named function, \`at <file>:<line>:<col>\`; use \`"(anonymous)"\` as \`fn\` then.
- \`line\` and \`col\` are **numbers**. A file can contain colons itself (\`http://localhost:3000/cart.js\`), so the line and column are the **last** two numbers.
- Skip lines with no line and column, such as \`at Array.forEach (<anonymous>)\` (built-in code), and empty lines.

The starter handles the simple cases, but it returns the line numbers as text and throws on the last line of the example.`,
  functionName: "parseStack",
  starter: `function parseStack(text) {
  const lines = text.split("\\n");
  const [name, message] = lines[0].split(": ");
  const frames = [];
  for (const line of lines.slice(1)) {
    const parts = line.trim().slice(3).split(" (");
    const fn = parts[0];
    const [file, row, col] = parts[1].replace(")", "").split(":");
    frames.push({ fn, file, line: row, col });
  }
  return { name, message, frames };
}
`,
  visibleTests: [
    {
      args: [SIMPLE],
      expected: {
        name: "TypeError",
        message: "Cannot read properties of undefined (reading 'price')",
        frames: [
          { fn: "lineTotal", file: "cart.js", line: 12, col: 18 },
          { fn: "cartTotal", file: "cart.js", line: 20, col: 22 },
          { fn: "(anonymous)", file: "main.js", line: 5, col: 13 },
        ],
      },
    },
    {
      args: [WITH_BUILT_IN],
      expected: {
        name: "RangeError",
        message: "Quantity must be 1 or more",
        frames: [
          { fn: "checkQty", file: "rules.js", line: 3, col: 11 },
          { fn: "validate", file: "rules.js", line: 9, col: 9 },
        ],
      },
    },
  ],
  hiddenTests: [
    {
      args: ["Error: Bad row: 4\n    at readRow (csv.js:8:3)"],
      expected: {
        name: "Error",
        message: "Bad row: 4",
        frames: [{ fn: "readRow", file: "csv.js", line: 8, col: 3 }],
      },
      label: "a message with a colon in it",
    },
    {
      args: ["Error\n    at http://localhost:3000/main.js:41:7"],
      expected: {
        name: "Error",
        message: "",
        frames: [{ fn: "(anonymous)", file: "http://localhost:3000/main.js", line: 41, col: 7 }],
      },
      label: "no message, and a file with colons",
    },
    {
      args: [
        "ValidationError: Email is required\n    at new Order (order.js:14:13)\n    at Shop.checkout (shop.js:30:5)\n",
      ],
      expected: {
        name: "ValidationError",
        message: "Email is required",
        frames: [
          { fn: "new Order", file: "order.js", line: 14, col: 13 },
          { fn: "Shop.checkout", file: "shop.js", line: 30, col: 5 },
        ],
      },
      label: "a constructor, a method and an empty last line",
    },
    {
      args: ["SyntaxError: Unexpected end of input"],
      expected: { name: "SyntaxError", message: "Unexpected end of input", frames: [] },
      label: "no frames at all",
    },
  ],
  solution: `function parseStack(text) {
  const [first, ...rest] = text.split("\\n");
  const colon = first.indexOf(": ");
  const name = colon === -1 ? first : first.slice(0, colon);
  const message = colon === -1 ? "" : first.slice(colon + 2);

  const frames = [];
  for (const raw of rest) {
    const match = raw.trim().match(/^at (?:(.+) \\()?(.+):(\\d+):(\\d+)\\)?$/);
    if (match) {
      frames.push({
        fn: match[1] ?? "(anonymous)",
        file: match[2],
        line: Number(match[3]),
        col: Number(match[4]),
      });
    }
  }
  return { name, message, frames };
}
`,
  explanation: `The starter fails in three ways, each a common parsing mistake:

- \`split(": ")\` cuts the message at **every** colon, and destructuring keeps only the first piece. Finding the **first** \`": "\` with \`indexOf\` and slicing around it keeps the rest of the message whole.
- \`split(":")\` gives text, so \`line\` was \`"12"\`, not \`12\`. Data read from text stays text until you convert it with \`Number(...)\`.
- It assumed every frame has \`(\`. A frame without a function name has no brackets, so \`parts[1]\` was \`undefined\` and calling \`replace\` on it threw a TypeError.

The solution's regular expression reads each frame in one go:

| Part | Matches |
| --- | --- |
| \`^at \` | the start of the trimmed line |
| \`(?:(.+) \\()?\` | optionally, a function name (group 1) and \` (\` |
| \`(.+)\` | the file (group 2) |
| \`:(\\d+):(\\d+)\` | two numbers after colons (groups 3 and 4) |
| \`\\)?$\` | an optional \`)\` at the very end |

Because the pattern has to end with \`:digits:digits\`, the file group takes everything up to the **last** two numbers, colons and all. A line like \`at Array.forEach (<anonymous>)\` has no numbers, so it does not match and is skipped. A missing group 1 is \`undefined\`, and \`??\` replaces it with \`"(anonymous)"\`.

Reading a real trace works the same way by eye: the first line says **what** went wrong, the first frame says **where**, and the frames below it say **how the program got there**.`,
  alternative: {
    code: `function parseStack(text) {
  const [first, ...rest] = text.split("\\n");
  const colon = first.indexOf(": ");
  const result = {
    name: colon === -1 ? first : first.slice(0, colon),
    message: colon === -1 ? "" : first.slice(colon + 2),
    frames: [],
  };
  for (const raw of rest) {
    const line = raw.trim().replace(/^at /, "");
    const open = line.lastIndexOf(" (");
    const fn = open === -1 ? "(anonymous)" : line.slice(0, open);
    const place = open === -1 ? line : line.slice(open + 2, -1);
    const parts = place.split(":");
    if (parts.length < 3) continue;
    const col = Number(parts.pop());
    const row = Number(parts.pop());
    if (Number.isNaN(row) || Number.isNaN(col)) continue;
    result.frames.push({ fn, file: parts.join(":"), line: row, col });
  }
  return result;
}
`,
    note: "Without a regular expression: split the place on colons, pop the last two pieces as the column and line, and join the rest back together as the file. More steps, but each one is easy to log while debugging.",
  },
});
