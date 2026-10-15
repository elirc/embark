import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const LINE_TOTAL = js("export function lineTotal(item) {", "  return item.price * item.qty;", "}");

const shop = (test: string) =>
  js(
    'import { lineTotal } from "./cart.js";',
    "",
    "function orderTotal(items) {",
    "  let total = 0;",
    `  for (let i = 0; ${test}; i++) {`,
    "    total += lineTotal(items[i]);",
    "  }",
    "  return total;",
    "}",
    "",
    "const basket = [",
    '  { name: "Tea", price: 4, qty: 2 },',
    '  { name: "Honey", price: 6, qty: 1 },',
    "];",
    'console.log("Total:", orderTotal(basket));',
  );

const TRACE_COMMENT = [
  "// TypeError: Cannot read properties of undefined (reading 'replaceAll')",
  "//     at countLetters (words.js:2:24)",
  "//     at longestWord (words.js:9:9)",
  "//     at main.js:4:13",
  "",
];

const readTrace = (fn: string, caller: string, line: string) =>
  js(
    ...TRACE_COMMENT,
    `const thrownIn = "${fn}";`,
    `const calledBy = "${caller}";`,
    `const callLine = ${line};`,
    "",
    'console.log(thrownIn, "was called by", calledBy, "on line", callLine);',
  );

const UNWIND = js(
  "function inner() {",
  '  console.log("inner starts");',
  '  throw new Error("stop");',
  "}",
  "",
  "function middle() {",
  '  console.log("middle starts");',
  "  inner();",
  '  console.log("middle ends");',
  "}",
  "",
  "function outer() {",
  "  try {",
  "    middle();",
  '    console.log("outer after middle");',
  "  } catch (error) {",
  '    console.log("outer caught", error.message);',
  "  }",
  '  console.log("outer ends");',
  "}",
  "",
  "outer();",
);

const LABELS = js(
  "export function formatLabel(name, qty) {",
  "  const title = name.toUpperCase();",
  '  return qty === 0 ? title + " (sold out)" : title + " x" + qty;',
  "}",
);

const shelf = (args: string) =>
  js(
    'import { formatLabel } from "./labels.js";',
    "",
    "const stock = [",
    '  { name: "jam", qty: 3 },',
    '  { name: "bread", qty: 0 },',
    "];",
    "",
    `const labels = stock.map((item) => formatLabel(${args}));`,
    "console.log(labels);",
  );

const FRAME_TAIL = ["", 'console.log(parseFrame("    at lineTotal (cart.js:2:15)"));'];

const parseFrame = (convert: boolean) =>
  js(
    "function parseFrame(text) {",
    '  let rest = text.trim().slice("at ".length);',
    '  let fn = "(top level)";',
    '  if (rest.endsWith(")")) {',
    '    const open = rest.indexOf(" (");',
    "    fn = rest.slice(0, open);",
    "    rest = rest.slice(open + 2, -1);",
    "  }",
    '  const [file, line, column] = rest.split(":");',
    convert
      ? "  return { fn, file, line: Number(line), column: Number(column) };"
      : "  return { fn, file, line, column };",
    "}",
    ...FRAME_TAIL,
  );

const APP_TRACE = [
  "TypeError: Cannot read properties of undefined (reading 'toFixed')",
  "    at formatPrice (prices.js:4:22)",
  "    at Array.map (<anonymous>)",
  "    at render (chart-library.js:880:12)",
  "    at drawBars (chart.js:14:9)",
].join("\n");

const OWN_TAIL = [
  "",
  "const trace = [",
  "  \"TypeError: Cannot read properties of undefined (reading 'qty')\",",
  '  "    at Array.reduce (<anonymous>)",',
  '  "    at sumBy (helpers-library.js:212:30)",',
  '  "    at stockCount (stock.js:7:10)",',
  '  "    at main.js:3:13",',
  '].join("\\n");',
  'console.log(firstOwnFrame(trace, ["stock.js", "main.js"]));',
];

export default defineLesson({
  slug: "stack-traces",
  track: "debugging-and-testing",
  title: "Reading stack traces",
  summary:
    "Read a stack trace frame by frame, find where an error was thrown and where it started, walk down the frames to the line that caused it, and skip frames from code you did not write.",
  minutes: 30,
  access: "pro",
  concepts: ["stack-traces", "call-stack", "errors", "debugging", "multi-file-programs"],
  glossary: ["stack-trace", "stack-frame", "column-number"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-anatomy.mdx"),
      example: {
        files: {
          "main.js": js(
            "function lineTotal(item) {",
            "  if (item.qty < 0) {",
            '    throw new RangeError("qty cannot be negative");',
            "  }",
            "  return item.price * item.qty;",
            "}",
            "",
            "function orderTotal(items) {",
            "  let total = 0;",
            "  for (const item of items) {",
            "    total += lineTotal(item);",
            "  }",
            "  return total;",
            "}",
            "",
            "function checkout(items) {",
            "  try {",
            '    return "Total: " + orderTotal(items);',
            "  } catch (error) {",
            '    return "Checkout failed: " + error.message;',
            "  }",
            "}",
            "",
            "console.log(checkout([{ price: 4, qty: 2 }]));",
            "console.log(checkout([{ price: 4, qty: -1 }]));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "read-the-trace",
        type: "blanks",
        prompt:
          "The comment at the top is a trace Hoist recorded for a program that finds the longest title in a list. Fill in the blanks from the trace alone: the function where the error was thrown, the function that called it, and the line number of that call.",
        mode: "console",
        starter: { "main.js": readTrace("{{thrown}}", "{{caller}}", "{{line}}") },
        solution: { "main.js": readTrace("countLetters", "longestWord", "9") },
        blanks: [
          { id: "thrown", answer: "countLetters" },
          { id: "caller", answer: "longestWord" },
          { id: "line", answer: "9" },
        ],
        wrongExample: { "main.js": readTrace("longestWord", "countLetters", "4") },
        checks: [
          {
            type: "value",
            name: "thrownIn",
            expected: "countLetters",
            message:
              "`thrownIn` should name the function in the top frame, where the error was thrown.",
          },
          {
            type: "value",
            name: "calledBy",
            expected: "longestWord",
            message: "`calledBy` should name the function in the frame just below the top one.",
          },
          {
            type: "value",
            name: "callLine",
            expected: 9,
            message: "`callLine` should be the line number, as a number, in the caller's frame.",
          },
        ],
        hints: [
          "The frame nearest the error line is the newest call. Each frame below it made the call above it.",
          "A frame reads `at name (file:line:column)`. The second number after the file name is the column, not the line. See the section on the anatomy of a trace and [stack frame](/reference/stack-frame).",
          'const thrownIn = "count_______";\nconst calledBy = "longest____";\nconst callLine = _;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "unwinding",
        type: "predict",
        prompt:
          "`inner` throws an error two calls deep, and `outer` catches it. Choose what the console shows. Remember which lines are skipped while the error travels down the stack.",
        mode: "console",
        starter: { "main.js": UNWIND },
        solution: { "main.js": UNWIND },
        answer: "middle starts\ninner starts\nouter caught stop\nouter ends",
        answerMode: "choose",
        options: [
          "middle starts\ninner starts\nouter caught stop\nouter ends",
          "middle starts\ninner starts\nmiddle ends\nouter caught stop\nouter ends",
          "middle starts\ninner starts\nouter after middle\nouter caught stop\nouter ends",
          "middle starts\ninner starts\nouter caught stop",
        ],
        wrongAnswer: "middle starts\ninner starts\nmiddle ends\nouter caught stop\nouter ends",
        hints: [
          "When `inner` throws, which functions are still waiting on the stack?",
          "A throw ends every frame between it and the nearest `catch`: their remaining lines never run. Code after the whole `try...catch` runs as normal. See the section on the anatomy of a trace and [stack trace](/reference/stack-trace).",
          "middle starts\ninner starts\nouter caught ____\nouter ____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "loop-past-the-end",
        type: "fix",
        prompt:
          "The shop should print `Total: 14`. Instead Hoist records this trace:\n\n```\nTypeError: Cannot read properties of undefined (reading 'price')\n    at lineTotal (cart.js:2:15)\n    at orderTotal (main.js:6:14)\n    at main.js:15:23\n```\n\n`lineTotal` in `cart.js` is correct. Walk one frame down, work out why `orderTotal` passes `undefined`, and fix it there.",
        mode: "console",
        starter: { "main.js": shop("i <= items.length"), "cart.js": LINE_TOTAL },
        solution: { "main.js": shop("i < items.length"), "cart.js": LINE_TOTAL },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Total: 14",
            message: "The console should show the basket's total, with no error.",
          },
          {
            type: "call",
            fn: "orderTotal",
            args: [[]],
            expected: 0,
            message: "An empty basket should total 0.",
          },
          {
            type: "call",
            fn: "orderTotal",
            args: [
              [
                { name: "Jam", price: 3, qty: 1 },
                { name: "Oats", price: 2, qty: 3 },
                { name: "Figs", price: 5, qty: 2 },
              ],
            ],
            expected: 19,
            message: "A basket of three items should add up all three lines.",
          },
        ],
        hints: [
          "Line 6 of `main.js` passes `items[i]`. For which value of `i` is `items[i]` undefined?",
          "A list of 2 items has indexes 0 and 1. A loop that also runs for `i` equal to `items.length` reads one item past the end. See the section on the anatomy of a trace and [off-by-one error](/reference/off-by-one-error).",
          "for (let i = 0; i _ items.length; i++) {",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-walk-down.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { lineTotal } from "./cart.js";',
            "",
            "try {",
            "  console.log(lineTotal({ price: 4, qty: 2 }));",
            "  console.log(lineTotal(undefined));",
            "} catch (error) {",
            '  console.log(error.name + ": " + error.message);',
            "}",
          ),
          "cart.js": js(
            "export function lineTotal(item) {",
            "  if (item === undefined) {",
            '    throw new TypeError("lineTotal needs an item, but got undefined");',
            "  }",
            "  return item.price * item.qty;",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "swapped-arguments",
        type: "fix",
        prompt:
          "This program should print the shelf labels `JAM x3` and `BREAD (sold out)`. Hoist records:\n\n```\nTypeError: name.toUpperCase is not a function\n    at formatLabel (labels.js:2:22)\n    at main.js:8:36\n    at main.js:8:22\n```\n\nThe middle frame has no function name: it is the arrow function passed to `map`. `formatLabel` is correct. Find the mistake in the frame that called it, and fix it there.",
        mode: "console",
        starter: { "main.js": shelf("item.qty, item.name"), "labels.js": LABELS },
        solution: { "main.js": shelf("item.name, item.qty"), "labels.js": LABELS },
        checks: [
          {
            type: "value",
            name: "labels",
            expected: ["JAM x3", "BREAD (sold out)"],
            message:
              "`labels` should hold one label per item, each starting with the item's name in capitals.",
          },
          {
            type: "output",
            mode: "equals",
            expected: '["JAM x3", "BREAD (sold out)"]',
            message: "The console should show the list of labels, with no error.",
          },
        ],
        hints: [
          "`name.toUpperCase is not a function` means `name` is not text. What value did the caller pass as the first argument?",
          "Arguments fill parameters by position: the first argument becomes `name`, the second `qty`. Compare the call on line 8 with the parameter list in `labels.js`. See the section on walking down a trace and [argument](/reference/argument).",
          "formatLabel(item.____, item.___)",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parse-frame",
        type: "code",
        prompt:
          'Write `parseFrame(text)`, which reads one frame line of a trace and returns an object `{ fn, file, line, column }`, with `line` and `column` as numbers. For a frame without a function name, `fn` is `"(top level)"`. So `"    at lineTotal (cart.js:2:15)"` gives `{ fn: "lineTotal", file: "cart.js", line: 2, column: 15 }`, and `"    at main.js:15:23"` gives `{ fn: "(top level)", file: "main.js", line: 15, column: 23 }`.',
        mode: "console",
        starter: {
          "main.js": js(
            "function parseFrame(text) {",
            "  // Split the frame into its function name, file, line and column.",
            "}",
            ...FRAME_TAIL,
          ),
        },
        solution: { "main.js": parseFrame(true) },
        wrongExample: { "main.js": parseFrame(false) },
        checks: [
          {
            type: "call",
            fn: "parseFrame",
            args: ["    at lineTotal (cart.js:2:15)"],
            expected: { fn: "lineTotal", file: "cart.js", line: 2, column: 15 },
            message:
              "A frame with a function name should give its name, file, line and column, with the numbers as numbers.",
          },
          {
            type: "call",
            fn: "parseFrame",
            args: ["    at main.js:15:23"],
            expected: { fn: "(top level)", file: "main.js", line: 15, column: 23 },
            message: "A frame without a function name is top-level code.",
          },
          {
            type: "call",
            fn: "parseFrame",
            args: ["    at Basket.total (basket.js:12:7)"],
            expected: { fn: "Basket.total", file: "basket.js", line: 12, column: 7 },
            message: "A method's frame keeps the whole name before the brackets.",
          },
        ],
        hints: [
          "Trim the spaces and drop the leading `at `. If what is left ends with `)`, there is a name before ` (`.",
          '`indexOf` finds where ` (` starts, `slice` cuts around it, and `split(":")` separates file, line and column. `Number(text)` turns digits into a number. See the section on the anatomy of a trace and [stack frame](/reference/stack-frame).',
          'let rest = text.trim().slice(3);\nlet fn = "(top level)";\nif (rest.endsWith(")")) {\n  const open = rest.indexOf(" (");\n  fn = rest.slice(0, ____);\n  rest = rest.slice(open + 2, __);\n}\nconst [file, line, column] = rest.split("_");\nreturn { fn, file, line: ______(line), column: ______(column) };',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-own-frame",
        type: "code",
        prompt: `Real traces mix your frames with frames from libraries and built-in methods, like this one from a bigger app:\n\n\`\`\`\n${APP_TRACE}\n\`\`\`\n\nWrite \`firstOwnFrame(trace, files)\`. \`trace\` is the whole trace as text and \`files\` is a list of your file names. Skip the first line (the error itself) and return the first frame line that contains one of your file names followed by \`:\`, with its spaces trimmed. Return \`null\` if no frame is yours. For the trace at the bottom of the starter it prints \`at stockCount (stock.js:7:10)\`.`,
        mode: "console",
        starter: {
          "main.js": js(
            "function firstOwnFrame(trace, files) {",
            "  // Return the first frame from one of your files, or null.",
            "}",
            ...OWN_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function firstOwnFrame(trace, files) {",
            '  const frames = trace.split("\\n").slice(1);',
            "  for (const frame of frames) {",
            "    for (const file of files) {",
            '      if (frame.includes(file + ":")) {',
            "        return frame.trim();",
            "      }",
            "    }",
            "  }",
            "  return null;",
            "}",
            ...OWN_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function firstOwnFrame(trace, files) {",
            '  const frames = trace.split("\\n").slice(1);',
            "  return frames[0].trim();",
            "}",
            ...OWN_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "firstOwnFrame",
            args: [APP_TRACE, ["prices.js", "chart.js"]],
            expected: "at formatPrice (prices.js:4:22)",
            message: "When the top frame is yours, it is the answer.",
          },
          {
            type: "call",
            fn: "firstOwnFrame",
            args: [APP_TRACE, ["chart.js"]],
            expected: "at drawBars (chart.js:14:9)",
            message:
              "Frames from built-in methods and libraries should be skipped until one of your files appears.",
          },
          {
            type: "call",
            fn: "firstOwnFrame",
            args: [APP_TRACE, ["main.js"]],
            expected: null,
            message: "When no frame comes from your files, the function should return null.",
          },
        ],
        hints: [
          "Split the trace into lines, drop the first, and check each line against each file name.",
          '`text.split("\\n")` gives the lines and `slice(1)` drops the first. `frame.includes(file + ":")` asks whether a frame is in that file. A `return` inside the loops stops at the first match. See the section on walking down a trace and [stack trace](/reference/stack-trace).',
          'const frames = trace.split("\\n").slice(_);\nfor (const frame of frames) {\n  for (const file of files) {\n    if (frame.________(file + ":")) {\n      return frame.____();\n    }\n  }\n}\nreturn ____;',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "trace-top",
      prompt: "What does the top frame of a stack trace tell you?",
      options: [
        {
          id: "a",
          text: "Where the error was thrown: the newest call",
          explanation:
            "Right. Start reading there, then walk down to find where the bad value came from.",
        },
        {
          id: "b",
          text: "Where the program started",
          explanation: "No. That is the bottom frame.",
        },
        {
          id: "c",
          text: "The line with the mistake, always",
          explanation:
            "No. It is where the problem was noticed. The mistake is often in a frame further down.",
        },
        {
          id: "d",
          text: "The first function you declared in the file",
          explanation: "No. Frames list calls that were running, not declarations.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "trace-location",
      prompt: "In the frame `at applyTax (tax.js:12:8)`, what does `8` mean?",
      options: [
        {
          id: "a",
          text: "The column: the 8th character on line 12",
          explanation: "Right. The numbers after the file name are line, then column.",
        },
        {
          id: "b",
          text: "The line number",
          explanation: "No. The line is 12; the second number is the column.",
        },
        {
          id: "c",
          text: "How many times applyTax was called",
          explanation: "No. A trace does not count calls.",
        },
        {
          id: "d",
          text: "The depth of the call stack",
          explanation: "No. You count frames for that.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "trace-no-name",
      prompt: "A frame reads `at main.js:20:5`, with no function name. What ran there?",
      options: [
        {
          id: "a",
          text: "Code at the top level of main.js, or a function with no name, such as an arrow callback",
          explanation:
            "Right. The bottom frame is usually top-level code; a nameless frame higher up is often a callback.",
        },
        {
          id: "b",
          text: "A built-in method such as map",
          explanation:
            "No. Built-in methods appear with their names, such as `Array.map (<anonymous>)`.",
        },
        {
          id: "c",
          text: "Nothing: the frame is broken",
          explanation: "No. The place is real; the code there just has no name.",
        },
        {
          id: "d",
          text: "The catch block that handled the error",
          explanation:
            "No. A trace lists the calls that led to the throw, not the code that caught it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "trace-library",
      prompt:
        "A trace's top three frames are in a library you did not write, and the fourth is in your `chart.js`. Where should you look first?",
      options: [
        {
          id: "a",
          text: "The chart.js frame: the first frame in your own code",
          explanation:
            "Right. Your code most likely passed the library something it did not expect.",
        },
        {
          id: "b",
          text: "The library's top frame",
          explanation:
            "No. Library code is used by many people and rarely the cause. Start where your code called it.",
        },
        {
          id: "c",
          text: "The last line of the trace",
          explanation: "No. The bottom frame is where things started, usually far from the cause.",
        },
        {
          id: "d",
          text: "Nowhere: the bug is in the library",
          explanation: "No. Check how your code called the library first.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "trace-walk",
      prompt:
        "The top frame fails on `user.name` because `user` is `undefined`, and that function's code is correct. What do you do next?",
      options: [
        {
          id: "a",
          text: "Step one frame down and see where the caller got the value it passed",
          explanation:
            "Right. Keep walking down until you find the line that produced the missing value.",
        },
        {
          id: "b",
          text: "Wrap the top frame's line in try...catch",
          explanation: "No. That hides the error and leaves the real mistake in place.",
        },
        {
          id: "c",
          text: "Delete the line that failed",
          explanation: "No. The line was right; it was given a bad value.",
        },
        {
          id: "d",
          text: "Run the program again until it works",
          explanation: "No. The same input gives the same error every time.",
        },
      ],
      correct: ["a"],
    },
  ],
});
