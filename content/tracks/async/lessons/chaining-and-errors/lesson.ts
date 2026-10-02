import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** A pretend server lookup that rejects for unknown players. */
const LOAD_SCORE = [
  "function loadScore(name) {",
  "  return new Promise((resolve, reject) => {",
  "    setTimeout(() => {",
  "      if (scores[name] === undefined) {",
  "        reject(new Error(`No player called ${name}`));",
  "      } else {",
  "        resolve(scores[name]);",
  "      }",
  "    }, 200);",
  "  });",
  "}",
];

const CHAIN_VALUES = js(
  "Promise.resolve(5)",
  "  .then((n) => {",
  "    console.log(n);",
  "    return n + 1;",
  "  })",
  "  .then((n) => {",
  "    console.log(n);",
  "    n * 2;",
  "  })",
  "  .then((n) => console.log(n));",
  'console.log("start");',
);

const CITY_HEAD = [
  'const users = { ada: { name: "Ada", cityId: 2 }, bo: { name: "Bo", cityId: 1 } };',
  'const cities = { 1: "Oslo", 2: "Lisbon" };',
  "",
  "// These pretend to ask a server. Each one returns a promise.",
  "function findUser(name) {",
  "  return new Promise((resolve) => setTimeout(() => resolve(users[name]), 200));",
  "}",
  "",
  "function findCity(id) {",
  "  return new Promise((resolve) => setTimeout(() => resolve(cities[id]), 200));",
  "}",
  "",
  "// Write cityOf(name) here.",
];

const CITY_CALL = ["", 'cityOf("ada").then((city) => console.log(`Ada lives in ${city}`));'];

const cityOf = (body: string[]) =>
  js(...CITY_HEAD, "function cityOf(name) {", ...body, "}", ...CITY_CALL);

const SCORES = "const scores = { ada: 42, bo: 17 };";

const showScores = (chain: string[]) =>
  js(
    SCORES,
    "",
    ...LOAD_SCORE,
    "",
    "function show(name) {",
    "  loadScore(name)",
    ...chain,
    "}",
    "",
    'show("ada");',
    'show("zed");',
  );

const SCORE_TEXT_CALLS = [
  "",
  'scoreText("ada").then((text) => console.log(text));',
  'scoreText("zed").then((text) => console.log(text));',
];

const scoreText = (chain: string[]) =>
  js(
    SCORES,
    "",
    ...LOAD_SCORE,
    "",
    "// Write scoreText(name) here.",
    "function scoreText(name) {",
    "  return loadScore(name)",
    ...chain,
    "}",
    ...SCORE_TEXT_CALLS,
  );

const spinner = (handle: string, cleanup: string) =>
  js(
    SCORES,
    "",
    ...LOAD_SCORE,
    "",
    'console.log("Spinner on");',
    'loadScore("zed")',
    "  .then((score) => console.log(`Score: ${score}`))",
    `  .${handle}((error) => console.log(\`Sorry: \${error.message}\`))`,
    `  .${cleanup}(() => console.log("Spinner off"));`,
  );

export default defineLesson({
  slug: "chaining-and-errors",
  track: "async",
  title: "Chaining and error handling",
  summary:
    "Chain promise steps that pass values along, keep chains flat by returning promises, and handle failure with catch, finally and thrown errors before it becomes an unhandled rejection.",
  minutes: 30,
  access: "pro",
  concepts: ["promises", "promise-chains", "then", "catch", "finally", "errors", "throw"],
  glossary: [
    "promise-chain",
    "promise-then",
    "promise-catch",
    "throw-statement",
    "promise-finally",
    "unhandled-rejection",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-chains.mdx"),
      example: {
        files: {
          "main.js": js(
            "Promise.resolve(2)",
            "  .then((n) => n * 10)",
            "  .then((n) => {",
            '    console.log("Got", n);',
            "    return n + 1;",
            "  })",
            '  .then((n) => console.log("Then got", n));',
            'console.log("Chain set up");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "chain-values",
        type: "predict",
        prompt:
          "Read the program and type what it prints, one value per line. Follow the value from step to step, and look closely at what each callback returns.",
        mode: "console",
        starter: { "main.js": CHAIN_VALUES },
        solution: { "main.js": CHAIN_VALUES },
        answer: "start\n5\n6\nundefined",
        wrongAnswer: "start\n5\n6\n12",
        hints: [
          "Which line runs during the script itself? Then follow the chain: what does each step return?",
          "A callback with braces returns `undefined` unless it says `return`. The second step calculates `n * 2` but never returns it. See the section on chains and [promise chain](/reference/promise-chain).",
          "start\n5\n6\n_________",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "city-of",
        type: "code",
        prompt:
          "`findUser(name)` and `findCity(id)` each return a promise. Write `cityOf(name)`: it should return a promise for the name of the city the user lives in. Find the user first, then use their `cityId` to find the city, chaining the second lookup onto the first rather than nesting it.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": js(...CITY_HEAD, "", ...CITY_CALL) },
        solution: {
          "main.js": cityOf(["  return findUser(name).then((user) => findCity(user.cityId));"]),
        },
        wrongExample: {
          "main.js": cityOf([
            "  return findUser(name).then((user) => {",
            "    findCity(user.cityId);",
            "  });",
          ]),
        },
        checks: [
          {
            type: "call",
            fn: "cityOf",
            args: ["bo"],
            expected: "Oslo",
            message: "cityOf should return a promise that is fulfilled with the user's city name.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Ada lives in Lisbon",
            message: "The call at the bottom should print where Ada lives.",
          },
        ],
        hints: [
          "Start the chain with `findUser(name)`, and return the whole chain from `cityOf`.",
          "When a `then` callback returns a promise, the chain waits for it and passes its value on. So return `findCity(...)` from the callback; if you use braces, write `return`. See the section on chains and [promise chain](/reference/promise-chain).",
          "function cityOf(name) {\n  return findUser(____).then((user) => findCity(user.______));\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-when-things-fail.mdx"),
      example: {
        files: {
          "main.js": js(
            "const prices = { tea: 3, cake: 4 };",
            "",
            'Promise.resolve("pie")',
            "  .then((item) => {",
            "    if (prices[item] === undefined) {",
            "      throw new Error(`We do not sell ${item}`);",
            "    }",
            "    return prices[item];",
            "  })",
            "  .then((price) => console.log(`That costs ${price}`))",
            "  .catch((error) => console.log(`Sorry: ${error.message}`))",
            '  .then(() => console.log("Next customer, please"));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "catch-in-the-middle",
        type: "fix",
        prompt:
          "`show(name)` should print the player's score, or a problem line when the player does not exist, and nothing else. For the unknown player it also prints `Score: undefined`. Find the bug and fix it.",
        mode: "console",
        fakeClock: true,
        starter: {
          "main.js": showScores([
            "    .catch((error) => console.log(`Problem: ${error.message}`))",
            "    .then((score) => console.log(`Score: ${score}`));",
          ]),
        },
        solution: {
          "main.js": showScores([
            "    .then((score) => console.log(`Score: ${score}`))",
            "    .catch((error) => console.log(`Problem: ${error.message}`));",
          ]),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Score: 42\nProblem: No player called zed",
            message:
              "The known player should get a score line and the unknown player only a problem line.",
          },
        ],
        hints: [
          "After the `.catch` callback runs, does the chain stop, or carry on to the step below it?",
          "A `.catch` recovers: the steps after it run with what it returned, here `undefined`. It only covers the steps before it, so it belongs at the end. See the section on when things fail and [catch (promise method)](/reference/promise-catch).",
          "  loadScore(name)\n    .then((score) => console.log(`Score: ${score}`))\n    ._____((error) => console.log(`Problem: ${error.message}`));",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "score-text",
        type: "code",
        prompt:
          "Write `scoreText(name)`. It returns a promise for one line of text: the name, a colon and the score, such as `ada: 42`, when the score loads; or the name followed by `: no score yet`, such as `zed: no score yet`, when loading fails. Build the text with `.then`, and recover with `.catch`.",
        mode: "console",
        fakeClock: true,
        starter: {
          "main.js": js(
            SCORES,
            "",
            ...LOAD_SCORE,
            "",
            "// Write scoreText(name) here.",
            "",
            ...SCORE_TEXT_CALLS,
          ),
        },
        solution: {
          "main.js": scoreText([
            "    .then((score) => `${name}: ${score}`)",
            "    .catch(() => `${name}: no score yet`);",
          ]),
        },
        wrongExample: { "main.js": scoreText(["    .then((score) => `${name}: ${score}`);"]) },
        checks: [
          {
            type: "call",
            fn: "scoreText",
            args: ["bo"],
            expected: "bo: 17",
            message: "For a known player, the promise should be fulfilled with the name and score.",
          },
          {
            type: "call",
            fn: "scoreText",
            args: ["max"],
            expected: "max: no score yet",
            message:
              "When the score cannot be loaded, the promise should still be fulfilled, with the fallback text.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "ada: 42\nzed: no score yet",
            message: "The two calls at the bottom should print one line each.",
          },
        ],
        hints: [
          "Start from `loadScore(name)` and return the chain. One step builds the text; another replaces a failure with the fallback.",
          "Whatever a `.catch` callback returns fulfils the promise, so returning the fallback text turns the failure into a normal value. Put the `.catch` after the `.then`. See the section on when things fail and [catch (promise method)](/reference/promise-catch).",
          "function scoreText(name) {\n  return loadScore(name)\n    .then((score) => `${name}: ${_____}`)\n    ._____(() => `${name}: no score yet`);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/07-finally-and-unhandled.mdx"),
      example: {
        files: {
          "main.js": js(
            SCORES,
            "",
            ...LOAD_SCORE,
            "",
            'console.log("Loading...");',
            'loadScore("zed")',
            "  .then((score) => console.log(`Score: ${score}`))",
            "  .catch((error) => console.log(`Sorry: ${error.message}`))",
            '  .finally(() => console.log("Loading message hidden"));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "spinner-off",
        type: "blanks",
        prompt:
          "A loading spinner shows while the score loads. Fill in the blanks so a failure prints the `Sorry` line instead of becoming an unhandled rejection, and the spinner is switched off whether loading worked or not.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": spinner("{{handle}}", "{{cleanup}}") },
        solution: { "main.js": spinner("catch", "finally") },
        blanks: [
          { id: "handle", answer: "catch" },
          { id: "cleanup", answer: "finally" },
        ],
        wrongExample: { "main.js": spinner("then", "finally") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Spinner on\nSorry: No player called zed\nSpinner off",
            message:
              "The spinner should switch on, the failure should print its Sorry line, and then the spinner should switch off.",
          },
        ],
        hints: [
          "One method handles a rejection. Another runs its callback whether the chain worked or failed.",
          "`.catch` receives the error; `.finally` runs either way and receives nothing. See the section on finally and unhandled rejections and [finally (promise method)](/reference/promise-finally).",
          '  .c____((error) => console.log(`Sorry: ${error.message}`))\n  .f______(() => console.log("Spinner off"));',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "return-a-promise",
      prompt:
        "A `then` callback returns another promise. What does the next `then` callback receive?",
      options: [
        {
          id: "a",
          text: "The promise object itself",
          explanation: "No. The chain unwraps it: it waits and passes on the value.",
        },
        {
          id: "b",
          text: "The value that promise is fulfilled with, once it is ready",
          explanation: "Right. This is what keeps chains flat instead of nested.",
        },
        {
          id: "c",
          text: "undefined, because promises cannot be returned",
          explanation:
            "No. Returning a promise from then is the normal way to chain a second lookup.",
        },
        {
          id: "d",
          text: "Nothing: the next step runs straight away without waiting",
          explanation: "No. The next step waits until the returned promise settles.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "missing-return",
      prompt: "What does the next step receive after `.then((n) => { n + 1; })`?",
      options: [
        {
          id: "a",
          text: "n + 1",
          explanation: "No. With braces, an arrow function needs return to give a value back.",
        },
        {
          id: "b",
          text: "n, unchanged",
          explanation: "No. The chain passes on what the callback returned, not what it received.",
        },
        {
          id: "c",
          text: "undefined",
          explanation: "Right. The sum is calculated and thrown away.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Returning nothing is allowed; the value is simply undefined.",
        },
      ],
      correct: ["c"],
    },
    {
      id: "throw-in-then",
      prompt: 'A `then` callback runs `throw new Error("Bad data")`. What happens next?',
      options: [
        {
          id: "a",
          text: "The program stops at once, like a crash in ordinary code",
          explanation:
            "No. Inside a then callback, the error rejects the promise that then returned.",
        },
        {
          id: "b",
          text: "The next then step receives the error as its value",
          explanation: "No. then steps are skipped while the chain is rejected.",
        },
        {
          id: "c",
          text: "The chain is rejected, and the later then steps are skipped until a catch",
          explanation: "Right. The catch callback receives the error.",
        },
        {
          id: "d",
          text: "The error is ignored, because the promise was already fulfilled",
          explanation:
            "No. The first promise was fulfilled, but the one that then returns is rejected.",
        },
      ],
      correct: ["c"],
    },
    {
      id: "catch-placement",
      prompt:
        "A chain is `load().catch(report).then(useIt)`, and `useIt` throws an error. What happens to that error?",
      options: [
        {
          id: "a",
          text: "report handles it",
          explanation: "No. A catch only covers the steps before it, and useIt comes after.",
        },
        {
          id: "b",
          text: "It becomes an unhandled rejection, because no catch comes after useIt",
          explanation:
            "Right. Hoist reports that a promise failed and nothing caught it. Move the catch to the end.",
        },
        {
          id: "c",
          text: "It is ignored, because the chain already has a catch",
          explanation:
            "No. Having a catch somewhere is not enough; it must come after the failing step.",
        },
        {
          id: "d",
          text: "load runs again",
          explanation: "No. Promises never restart work on their own.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "finally-runs",
      prompt: "When does the callback passed to `.finally` run?",
      options: [
        {
          id: "a",
          text: "Only when the chain succeeds",
          explanation: "No. That is a then at the end of the chain.",
        },
        {
          id: "b",
          text: "Only when the chain fails",
          explanation: "No. That is catch.",
        },
        {
          id: "c",
          text: "Once the chain before it has settled, whether it succeeded or failed",
          explanation:
            "Right. It is for clean-up such as hiding a spinner, and it receives nothing.",
        },
        {
          id: "d",
          text: "Straight away, before the chain starts",
          explanation: "No. Like every promise callback, it waits for the promise to settle.",
        },
      ],
      correct: ["c"],
    },
  ],
});
