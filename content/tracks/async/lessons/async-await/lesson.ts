import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const BREW_EXAMPLE = js(
  "async function brew() {",
  '  console.log("brew starts");',
  '  const tea = await Promise.resolve("mint tea");',
  '  console.log("brew got", tea);',
  "}",
  "",
  'console.log("before the call");',
  "brew();",
  'console.log("after the call");',
);

const PICK = js(
  "async function pick() {",
  '  console.log("picking");',
  '  const fruit = await Promise.resolve("plum");',
  '  console.log("picked", fruit);',
  "  return fruit.toUpperCase();",
  "}",
  "",
  'console.log("start");',
  'pick().then((name) => console.log("result", name));',
  'console.log("end of script");',
);

const COOK = [
  "// The kitchen takes half a second to cook anything.",
  "function cook(dish) {",
  "  return new Promise((resolve) => {",
  "    setTimeout(() => resolve(`${dish} is ready`), 500);",
  "  });",
  "}",
  "",
];

const serve = (...body: string[]) =>
  js(
    ...COOK,
    "// Rewrite serve as an async function that uses await instead of then.",
    ...body,
    "",
    'console.log(await serve("Lentil soup"));',
  );

const BREW = [
  "function brew(kind) {",
  "  return new Promise((resolve) => {",
  "    setTimeout(() => resolve(`${kind} tea`), 300);",
  "  });",
  "}",
  "",
];

const morning = (head: string) =>
  js(
    ...BREW,
    `${head} {`,
    '  const tea = await brew("green");',
    "  console.log(`Drinking ${tea}`);",
    "}",
    "",
    "morning();",
  );

const seat = (tryWord: string, awaitWord: string, catchWord: string) =>
  js(
    "// Looks up a seat. Unknown tickets are rejected after a short wait.",
    "function findSeat(ticket) {",
    "  return new Promise((resolve, reject) => {",
    "    setTimeout(() => {",
    '      if (ticket === "A12") {',
    '        resolve("14C");',
    "      } else {",
    "        reject(new Error(`No booking for ${ticket}`));",
    "      }",
    "    }, 200);",
    "  });",
    "}",
    "",
    "async function showSeat(ticket) {",
    `  ${tryWord} {`,
    `    const seat = ${awaitWord}findSeat(ticket);`,
    "    console.log(`${ticket}: seat ${seat}`);",
    `  } ${catchWord} (error) {`,
    "    console.log(`${ticket}: ${error.message}`);",
    "  }",
    "}",
    "",
    'await showSeat("A12");',
    'await showSeat("B07");',
  );

const KITCHEN = [
  "function cook(dish, ms) {",
  "  return new Promise((resolve) => {",
  "    setTimeout(() => resolve(dish), ms);",
  "  });",
  "}",
  "",
  "const start = Date.now();",
  "// Both dishes take 1000 ms. Start both before you wait for either.",
];

const KITCHEN_TAIL = [
  "const elapsed = Date.now() - start;",
  "console.log(`${soup} and ${bread} after ${elapsed} ms`);",
];

const kitchen = (...middle: string[]) => js(...KITCHEN, ...middle, ...KITCHEN_TAIL);

export default defineLesson({
  slug: "async-await",
  track: "async",
  title: "async and await",
  summary:
    "Write promise code that reads from top to bottom with async functions and await, catch failures with try...catch, and start independent jobs together instead of one after another.",
  minutes: 25,
  access: "pro",
  concepts: ["async-functions", "await", "try-catch", "promises", "parallel-work"],
  glossary: ["async-function", "await", "try-catch"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-async-functions.mdx"),
      example: { files: { "main.js": BREW_EXAMPLE }, mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pick-order",
        type: "predict",
        prompt:
          "Read the program and type the five lines it prints, in order. Think about what happens at the `await` and when the `then` callback runs. Then run it to check.",
        mode: "console",
        starter: { "main.js": PICK },
        solution: { "main.js": PICK },
        answer: "start\npicking\nend of script\npicked plum\nresult PLUM",
        wrongAnswer: "start\npicking\npicked plum\nresult PLUM\nend of script",
        hints: [
          "Which lines run before `pick()` reaches its `await`, and which run after it?",
          "At the first `await`, the async function hands back its promise and the script carries on. The rest of `pick` runs later, as a microtask. See the section on async functions and [await](/reference/await).",
          "start\npicking\n___ __ ______\npicked plum\nresult ____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "serve-with-await",
        type: "code",
        prompt:
          "`serve(dish)` waits for `cook(dish)` with `then` and adds `. Enjoy!` to the message. Rewrite it as an async function that uses `await` instead of `then`. It should still give back a promise of the full message, such as `Lentil soup is ready. Enjoy!`.",
        mode: "console",
        fakeClock: true,
        starter: {
          "main.js": serve(
            "function serve(dish) {",
            "  return cook(dish).then((message) => `${message}. Enjoy!`);",
            "}",
          ),
        },
        solution: {
          "main.js": serve(
            "async function serve(dish) {",
            "  const message = await cook(dish);",
            "  return `${message}. Enjoy!`;",
            "}",
          ),
        },
        wrongExample: {
          "main.js": serve(
            "async function serve(dish) {",
            "  const message = cook(dish);",
            "  return `${message}. Enjoy!`;",
            "}",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "serve",
            args: ["Pancakes"],
            expected: "Pancakes is ready. Enjoy!",
            message:
              "serve(dish) should give back a promise of the cooked message with `. Enjoy!` added.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "await" },
            within: "serve",
            message: "Use await inside serve to wait for cook(dish).",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "then" },
            within: "serve",
            message: "serve should not call then any more: await takes its place.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Lentil soup is ready. Enjoy!",
            message: "The console should show the message for the lentil soup.",
          },
        ],
        hints: [
          "Put `async` in front of `function`, then wait for `cook(dish)` on its own line.",
          "Inside an async function, `await promise` gives you the promise's value. Without `await`, you get the promise itself, which prints as `[object Promise]`. See the section on async functions and [async function](/reference/async-function).",
          "async function serve(dish) {\n  const message = _____ cook(dish);\n  return `${message}. Enjoy!`;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-errors-with-try-catch.mdx"),
      example: {
        files: {
          "main.js": js(
            "function checkTicket(code) {",
            "  return new Promise((resolve, reject) => {",
            "    setTimeout(() => {",
            '      if (code === "T100") {',
            "        resolve(`Ticket ${code} is valid`);",
            "      } else {",
            "        reject(new Error(`Ticket ${code} is not valid`));",
            "      }",
            "    }, 300);",
            "  });",
            "}",
            "",
            "async function enter(code) {",
            "  try {",
            "    const message = await checkTicket(code);",
            "    console.log(message);",
            "  } catch (error) {",
            '    console.log("Stopped at the gate:", error.message);',
            "  }",
            '  console.log("Next, please");',
            "}",
            "",
            'await enter("T100");',
            'await enter("X7");',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "morning-tea",
        type: "fix",
        prompt:
          "This program should print `Drinking green tea`, but it does not run at all: Chrome reports `SyntaxError: Unexpected reserved word` on the line with `await`. Fix the function so that it can wait for the tea.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": morning("function morning()") },
        solution: { "main.js": morning("async function morning()") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Drinking green tea",
            message: "The console should show which tea is being drunk.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "await" },
            within: "morning",
            message: "Keep the await inside morning: it waits for the tea to brew.",
          },
        ],
        hints: [
          "`await` is allowed in only two places. Is `morning` one of them?",
          "`await` works inside an async function and at the top level of a module. A plain function cannot pause, so the program is rejected before it runs. See the section on errors and [async function](/reference/async-function).",
          '_____ function morning() {\n  const tea = await brew("green");\n  console.log(`Drinking ${tea}`);\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "find-a-seat",
        type: "blanks",
        prompt:
          "`findSeat` rejects for tickets it does not know. Fill in the blanks so that `showSeat` waits for the seat and, when the lookup fails, prints the error message instead of stopping. The program should print `A12: seat 14C`, then `B07: No booking for B07`.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": seat("{{try}}", "{{await}} ", "{{catch}}") },
        solution: { "main.js": seat("try", "await ", "catch") },
        blanks: [
          { id: "try", answer: "try" },
          { id: "await", answer: "await" },
          { id: "catch", answer: "catch" },
        ],
        wrongExample: { "main.js": seat("try", "", "catch") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "A12: seat 14C\nB07: No booking for B07",
            message:
              "The console should show the seat for A12, then the error message for B07, each on its own line.",
          },
        ],
        hints: [
          "One block holds the lines that might fail, the other runs when they do. And something has to wait for the promise.",
          "`try { ... } catch (error) { ... }` runs the `try` block and jumps to `catch` when a line throws. A rejected promise only throws where you `await` it. See the section on errors and [try...catch](/reference/try-catch).",
          "  t__ {\n    const seat = a____ findSeat(ticket);\n    ...\n  } c____ (error) {",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-one-after-another.mdx"),
      example: {
        files: {
          "main.js": js(
            "function cook(dish, ms) {",
            "  return new Promise((resolve) => {",
            "    setTimeout(() => resolve(dish), ms);",
            "  });",
            "}",
            "",
            "// One after another",
            "let start = Date.now();",
            'const soup = await cook("soup", 300);',
            'const bread = await cook("bread", 300);',
            "let rounded = Math.round((Date.now() - start) / 100) * 100;",
            "console.log(`${soup} and ${bread}: about ${rounded} ms`);",
            "",
            "// Started together",
            "start = Date.now();",
            'const pieCooking = cook("pie", 300);',
            'const teaCooking = cook("tea", 300);',
            "const pie = await pieCooking;",
            "const tea = await teaCooking;",
            "rounded = Math.round((Date.now() - start) / 100) * 100;",
            "console.log(`${pie} and ${tea}: about ${rounded} ms`);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cook-together",
        type: "code",
        prompt:
          "This kitchen cooks soup and bread one after the other, so both are ready after 2000 ms. The dishes do not depend on each other. Change the program so that both start cooking straight away and `elapsed` is 1000. Keep the variable names `soup`, `bread` and `elapsed`.",
        mode: "console",
        fakeClock: true,
        starter: {
          "main.js": kitchen(
            'const soup = await cook("soup", 1000);',
            'const bread = await cook("bread", 1000);',
          ),
        },
        solution: {
          "main.js": kitchen(
            'const soupCooking = cook("soup", 1000);',
            'const breadCooking = cook("bread", 1000);',
            "const soup = await soupCooking;",
            "const bread = await breadCooking;",
          ),
        },
        wrongExample: {
          "main.js": kitchen(
            'const soup = await cook("soup", 1000);',
            'const breadCooking = cook("bread", 1000);',
            "const bread = await breadCooking;",
          ),
        },
        checks: [
          {
            type: "value",
            name: "elapsed",
            expected: 1000,
            message:
              "Both dishes should be ready 1000 ms after the start, so both must start cooking before you wait.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "soup and bread after 1000 ms",
            message: "The console should name both dishes and the time they took together.",
          },
        ],
        hints: [
          "When does the bread start cooking in the starter? Only after the soup is ready.",
          "A promise starts its work when you call the function that makes it. Call `cook` twice, keep both promises, and only then `await` them. See the section on one job after another and [await](/reference/await).",
          'const soupCooking = cook("soup", 1000);\nconst breadCooking = ____("bread", 1000);\nconst soup = await ___________;\nconst bread = await ____________;',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "async-returns",
      prompt: "What does calling `async function total() { return 7; }` as `total()` give back?",
      options: [
        {
          id: "a",
          text: "A promise that fulfils with `7`",
          explanation:
            "Right. An async function always returns a promise, wrapping what you return.",
        },
        {
          id: "b",
          text: "The number `7`",
          explanation:
            "No. The caller gets a promise. Use `await total()` or `total().then(...)` to get the 7.",
        },
        {
          id: "c",
          text: "`undefined`, because nothing is awaited",
          explanation: "No. An async function returns a promise even when it never uses await.",
        },
        {
          id: "d",
          text: "A function",
          explanation: "No. Calling a function runs it; the result here is a promise.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "where-await",
      prompt: "Where can you write `await`?",
      options: [
        {
          id: "a",
          text: "Inside an async function, or at the top level of a module",
          explanation:
            "Right. Those are the two places that can pause. Hoist runs main.js as a module, so top-level await works there.",
        },
        {
          id: "b",
          text: "Inside any function",
          explanation:
            "No. A plain function cannot pause; the browser reports a SyntaxError before anything runs.",
        },
        {
          id: "c",
          text: "Only inside a then callback",
          explanation: "No. await replaces then; it does not need one.",
        },
        {
          id: "d",
          text: "Only in front of fetch",
          explanation: "No. You can await any promise.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "await-rejects",
      prompt: "What happens when the promise you `await` rejects?",
      options: [
        {
          id: "a",
          text: "`await` throws the rejection reason as an error on that line",
          explanation:
            "Right. Catch it with try...catch around the await, or the async function's own promise rejects.",
        },
        {
          id: "b",
          text: "`await` gives back `undefined` and the function carries on",
          explanation: "No. A rejection is never silently turned into undefined.",
        },
        {
          id: "c",
          text: "The program waits forever",
          explanation: "No. A rejected promise has settled, so await stops waiting and throws.",
        },
        {
          id: "d",
          text: "The browser reloads the page",
          explanation: "No. It is an ordinary error that you can catch.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sequential-time",
      prompt:
        "`slow()` returns a promise that takes 1 second. About how long does `const a = await slow(); const b = await slow();` take?",
      options: [
        {
          id: "a",
          text: "About 2 seconds",
          explanation:
            "Right. The second call starts only after the first await is done. Start both first to finish in about 1 second.",
        },
        {
          id: "b",
          text: "About 1 second",
          explanation:
            "No. That needs both calls made before either await, so the two waits overlap.",
        },
        {
          id: "c",
          text: "No time at all",
          explanation: "No. Each await waits for its promise to settle.",
        },
        {
          id: "d",
          text: "It depends on the order of the variables",
          explanation: "No. The names do not matter; when each call starts does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "await-order",
      prompt:
        'With `async function f() { console.log("b"); await null; console.log("d"); }`, what does `console.log("a"); f(); console.log("c");` print?',
      options: [
        {
          id: "a",
          text: "a, b, c, d",
          explanation:
            "Right. f runs up to its await, the script prints c, and the rest of f runs afterwards as a microtask.",
        },
        {
          id: "b",
          text: "a, b, d, c",
          explanation: "No. await always pauses the function, even for a value that is ready.",
        },
        {
          id: "c",
          text: "a, c, b, d",
          explanation: "No. The lines before the first await run straight away, during the call.",
        },
        {
          id: "d",
          text: "a, c, d, b",
          explanation: "No. b is printed during the call, before anything after it.",
        },
      ],
      correct: ["a"],
    },
  ],
});
