import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const EXECUTOR_ORDER = js(
  'console.log("1");',
  "const promise = new Promise((resolve) => {",
  '  console.log("2");',
  '  resolve("4");',
  "});",
  "promise.then((value) => console.log(value));",
  'console.log("3");',
);

const DELAY_CALLS = [
  "",
  'console.log("Ready");',
  'delay(1000).then(() => console.log("Go!"));',
  'delay(500).then(() => console.log("Steady"));',
];

const delay = (body: string[]) =>
  js("// Write delay(ms) here.", "function delay(ms) {", ...body, "}", ...DELAY_CALLS);

const TICKET_HEAD = [
  'const seats = { A12: "14C", B07: "3A" };',
  "",
  "// Write checkTicket(code) here.",
];

const TICKET_CALLS = [
  "",
  'checkTicket("A12").then((seat) => console.log(`Seat ${seat}`));',
  'checkTicket("Z99").catch((error) => console.log(error.message));',
];

const ticket = (failure: string) =>
  js(
    ...TICKET_HEAD,
    "function checkTicket(code) {",
    "  return new Promise((resolve, reject) => {",
    "    setTimeout(() => {",
    "      if (seats[code] !== undefined) {",
    "        resolve(seats[code]);",
    "      } else {",
    `        ${failure}`,
    "      }",
    "    }, 200);",
    "  });",
    "}",
    ...TICKET_CALLS,
  );

const kettle = (then: string) =>
  js(
    "function delay(ms) {",
    "  return new Promise((resolve) => setTimeout(resolve, ms));",
    "}",
    "",
    'console.log("Kettle on");',
    `delay(1000).then(${then});`,
    'console.log("Getting cups");',
  );

const scoreFor = (create: string, deliver: string) =>
  js(
    "const scores = { ada: 42, bo: 17 };",
    "",
    "function getScore(name, callback) {",
    "  setTimeout(() => callback(scores[name]), 200);",
    "}",
    "",
    "function scoreFor(name) {",
    `  return ${create}((resolve) => {`,
    `    getScore(name, ${deliver});`,
    "  });",
    "}",
    "",
    'scoreFor("bo").then((score) => console.log(`Bo scored ${score}`));',
    'console.log("Asking...");',
  );

export default defineLesson({
  slug: "promises",
  track: "async",
  title: "Promises",
  summary:
    "Use promises to stand for results that are not ready yet: create them with resolve and reject, read them with then and catch, and wrap callback-style code in a promise.",
  minutes: 25,
  access: "pro",
  concepts: ["promises", "promise-states", "then", "catch", "asynchronous", "errors"],
  glossary: ["promise", "promise-state", "promise-then", "promise-catch"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-a-promise.mdx"),
      example: {
        files: {
          "main.js": js(
            "const soup = new Promise((resolve) => {",
            '  setTimeout(() => resolve("tomato soup"), 500);',
            "});",
            "",
            'console.log("Order placed");',
            "soup.then((dish) => {",
            "  console.log(`Your ${dish} is ready`);",
            "});",
            'console.log("Finding a table");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "executor-order",
        type: "predict",
        prompt:
          "Read the program and type what it prints, one value per line. Think about when the function passed to `new Promise` runs, and when the `then` callback runs.",
        mode: "console",
        starter: { "main.js": EXECUTOR_ORDER },
        solution: { "main.js": EXECUTOR_ORDER },
        answer: "1\n2\n3\n4",
        wrongAnswer: "1\n3\n2\n4",
        hints: [
          "Two of the callbacks here run at different times. Which one runs during the script?",
          "The function passed to `new Promise` runs straight away. A `then` callback always waits in the microtask queue until the script has finished, even when the promise is already fulfilled. See the section on what a promise is and [then (promise method)](/reference/promise-then).",
          "1\n_\n_\n4",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "write-delay",
        type: "code",
        prompt:
          "Write `delay(ms)`. It should return a promise that is fulfilled after `ms` milliseconds; the value does not matter. The calls below should then print `Ready`, `Steady` and `Go!`, in that order.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": js("// Write delay(ms) here.", "", ...DELAY_CALLS) },
        solution: {
          "main.js": delay([
            "  return new Promise((resolve) => {",
            "    setTimeout(resolve, ms);",
            "  });",
          ]),
        },
        wrongExample: {
          "main.js": delay([
            "  new Promise((resolve) => {",
            "    setTimeout(resolve, ms);",
            "  });",
          ]),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Ready\nSteady\nGo!",
            message:
              "The program should print Ready at once, then each word when its delay is over, shortest delay first.",
          },
        ],
        hints: [
          "`delay` must give back a promise, and something must fulfil that promise later.",
          "Return `new Promise((resolve) => { ... })`, and inside it set a timer that calls `resolve` after `ms` milliseconds. Without `return`, the caller gets `undefined`, which has no `.then`. See the section on what a promise is and [promise](/reference/promise).",
          "function delay(ms) {\n  ______ new Promise((resolve) => {\n    setTimeout(_______, ms);\n  });\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-resolve-and-reject.mdx"),
      example: {
        files: {
          "main.js": js(
            "function checkStock(item) {",
            "  return new Promise((resolve, reject) => {",
            "    setTimeout(() => {",
            '      if (item === "kite") {',
            '        resolve("1 kite left");',
            "      } else {",
            "        reject(new Error(`No ${item} in stock`));",
            "      }",
            "    }, 300);",
            "  });",
            "}",
            "",
            'checkStock("kite")',
            "  .then((note) => console.log(note))",
            "  .catch((error) => console.log(`Sorry: ${error.message}`));",
            "",
            'checkStock("drum")',
            "  .then((note) => console.log(note))",
            "  .catch((error) => console.log(`Sorry: ${error.message}`));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "check-ticket",
        type: "code",
        prompt:
          'Write `checkTicket(code)`. It returns a promise. After 200 milliseconds, if `seats` has a seat for the code, the promise is fulfilled with that seat, such as `14C`. Otherwise it is rejected with an `Error` whose message is `Unknown ticket` followed by the code, for example `new Error("Unknown ticket Z99")` for `Z99`.',
        mode: "console",
        fakeClock: true,
        starter: { "main.js": js(...TICKET_HEAD, "", ...TICKET_CALLS) },
        solution: { "main.js": ticket("reject(new Error(`Unknown ticket ${code}`));") },
        wrongExample: { "main.js": ticket("resolve(`Unknown ticket ${code}`);") },
        checks: [
          {
            type: "call",
            fn: "checkTicket",
            args: ["B07"],
            expected: "3A",
            message: "A code that has a seat should fulfil the promise with that seat.",
          },
          {
            type: "call",
            fn: "checkTicket",
            args: ["Q55"],
            throws: { name: "Error", messageIncludes: "Unknown ticket Q55" },
            message:
              "A code with no seat should reject the promise with an Error whose message names the code.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Seat 14C\nUnknown ticket Z99",
            message:
              "The two calls at the bottom should print the seat for A12, then the error message for Z99.",
          },
        ],
        hints: [
          "Start from the shape of `checkStock` in the example: return a new promise and decide inside a timer.",
          "Call `resolve(seats[code])` when the seat exists, and `reject(new Error(...))` when it does not. A failure must be rejected, not resolved with an error text, or `.catch` never runs. See the section on resolve and reject and [catch (promise method)](/reference/promise-catch).",
          "function checkTicket(code) {\n  return new Promise((resolve, reject) => {\n    setTimeout(() => {\n      if (seats[code] !== undefined) {\n        _______(seats[code]);\n      } else {\n        ______(new Error(`Unknown ticket ${____}`));\n      }\n    }, 200);\n  });\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "kettle-too-soon",
        type: "fix",
        prompt:
          "The kettle should boil one second after it is switched on, so `Kettle boiled` should be the last line. Instead it prints straight away, before `Getting cups`. Find the bug and fix it.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": kettle('console.log("Kettle boiled")') },
        solution: { "main.js": kettle('() => console.log("Kettle boiled")') },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Kettle on\nGetting cups\nKettle boiled",
            message:
              "The boiled line should only print once the one-second delay is over, after the cups line.",
          },
        ],
        hints: [
          "What does `.then` receive here: a function, or the result of calling one?",
          "`.then` needs a function to call later. `console.log(...)` with brackets runs now and passes its return value, `undefined`. Wrap it in an arrow function. See the section on what a promise is and [then (promise method)](/reference/promise-then).",
          'delay(1000).then(__ => console.log("Kettle boiled"));',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/07-creating-and-consuming.mdx"),
      example: {
        files: {
          "main.js": js(
            "function bake(item, ms, done) {",
            "  setTimeout(() => done(item), ms);",
            "}",
            "",
            "function bakeLater(item, ms) {",
            "  return new Promise((resolve) => {",
            "    bake(item, ms, resolve);",
            "  });",
            "}",
            "",
            'bakeLater("bread", 300).then((item) => console.log(`${item} is out of the oven`));',
            'Promise.resolve("butter").then((item) => console.log(`${item} was ready already`));',
            'console.log("Oven on");',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "wrap-get-score",
        type: "blanks",
        prompt:
          "`getScore` is the callback-style function from the last lesson. Fill in the blanks so `scoreFor(name)` wraps it and returns a promise for the score. The program should print `Asking...`, then Bo's score.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": scoreFor("{{create}}", "{{deliver}}") },
        solution: { "main.js": scoreFor("new Promise", "resolve") },
        blanks: [
          { id: "create", answer: "new Promise" },
          { id: "deliver", answer: "resolve", accept: ["(score) => resolve(score)"] },
        ],
        wrongExample: { "main.js": scoreFor("new Promise", "resolve()") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Asking...\nBo scored 17",
            message: "The asking line should print first, then Bo's score once it arrives.",
          },
          {
            type: "call",
            fn: "scoreFor",
            args: ["ada"],
            expected: 42,
            message: "scoreFor should return a promise that is fulfilled with the player's score.",
          },
        ],
        hints: [
          "The first blank makes the promise. The second is the callback `getScore` calls with the score.",
          "Return `new Promise((resolve) => ...)` and give `getScore` the `resolve` function itself as its callback, without brackets, so `getScore` calls it with the score. See the section on creating and consuming and [promise](/reference/promise).",
          "  return ___ Promise((resolve) => {\n    getScore(name, _______);\n  });",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "fresh-state",
      prompt: "A promise has just been made and its timer has not fired yet. What state is it in?",
      options: [
        {
          id: "a",
          text: "Pending",
          explanation: "Right. Every promise starts pending until resolve or reject is called.",
        },
        {
          id: "b",
          text: "Fulfilled with undefined",
          explanation: "No. It is not fulfilled until resolve is called.",
        },
        {
          id: "c",
          text: "Rejected, because there is no value yet",
          explanation: "No. Rejected means the work failed, not that it is unfinished.",
        },
        {
          id: "d",
          text: "Settled",
          explanation: "No. Settled means fulfilled or rejected, and neither has happened yet.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "executor-timing",
      prompt: "When does the function you pass to `new Promise(...)` run?",
      options: [
        {
          id: "a",
          text: "Straight away, while the promise is being made",
          explanation: "Right. It starts the work at once; only the then callbacks wait.",
        },
        {
          id: "b",
          text: "When someone calls `.then` on the promise",
          explanation: "No. The work starts whether or not anyone calls then.",
        },
        {
          id: "c",
          text: "From the microtask queue, after the script",
          explanation:
            "No. That is when then callbacks run, not the function given to new Promise.",
        },
        {
          id: "d",
          text: "Only when resolve is called",
          explanation:
            "No. resolve is called from inside that function, so it must already be running.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "settles-once",
      prompt:
        'Inside a promise, the code calls `resolve("red")` and then `resolve("blue")`. What value does `.then` receive?',
      options: [
        {
          id: "a",
          text: '"blue", the latest value',
          explanation: "No. Once settled, a promise never changes, so the second call is ignored.",
        },
        {
          id: "b",
          text: '"red"',
          explanation: "Right. A promise settles once; later resolve and reject calls are ignored.",
        },
        {
          id: "c",
          text: "Both, one after the other",
          explanation: "No. A then callback runs once with one value.",
        },
        {
          id: "d",
          text: "Nothing: calling resolve twice is an error",
          explanation: "No. It is allowed, just ignored, which is why it can hide bugs.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "log-a-promise",
      prompt: '`const order = checkStock("kite"); console.log(order);` What does the console show?',
      options: [
        {
          id: "a",
          text: "The text 1 kite left",
          explanation: "No. The value is not ready yet, and order is the promise, not the value.",
        },
        {
          id: "b",
          text: "undefined",
          explanation: "No. checkStock returns a promise, so order holds one.",
        },
        {
          id: "c",
          text: "A Promise object",
          explanation: "Right. To get at the value, use order.then((note) => ...).",
        },
        {
          id: "d",
          text: "An error, because promises cannot be logged",
          explanation: "No. Any value can be logged; it just shows the promise itself.",
        },
      ],
      correct: ["c"],
    },
    {
      id: "handle-failure",
      prompt: "A function returns a promise that may be rejected. How do you handle the failure?",
      options: [
        {
          id: "a",
          text: "Call `.catch` with a callback that receives the error",
          explanation: "Right. The catch callback runs only when the promise is rejected.",
        },
        {
          id: "b",
          text: "Check whether the promise equals `undefined`",
          explanation: "No. A rejected promise is still a promise object.",
        },
        {
          id: "c",
          text: "Call `reject` yourself",
          explanation:
            "No. reject belongs to the code that creates the promise, not the code that uses it.",
        },
        {
          id: "d",
          text: "Nothing: a rejected promise is ignored",
          explanation: "No. A rejection nobody handles is reported as an error.",
        },
      ],
      correct: ["a"],
    },
  ],
});
