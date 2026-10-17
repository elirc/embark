import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const NESTED_TIMERS = js(
  "setTimeout(() => {",
  '  console.log("A");',
  '  setTimeout(() => console.log("B"), 0);',
  "}, 100);",
  'setTimeout(() => console.log("C"), 150);',
  'setTimeout(() => console.log("D"), 50);',
  'console.log("E");',
);

const REMIND_CALLS = [
  "",
  'remind("stretch", 3000);',
  'remind("drink water", 1000);',
  'console.log("Reminders set");',
];

const remind = (body: string[]) =>
  js(
    "// Write remind(message, ms) here.",
    "function remind(message, ms) {",
    ...body,
    "}",
    ...REMIND_CALLS,
  );

const rollDie = (deliver: string) =>
  js(
    "function rollDie(callback) {",
    "  setTimeout(() => {",
    "    const roll = 4; // in this example the die always shows 4",
    `    ${deliver}`,
    "  }, 500);",
    "}",
    "",
    "rollDie((roll) => console.log(`You rolled ${roll}`));",
  );

const SCORES_HEAD = [
  "const scores = { ada: 42, bo: 17 };",
  "",
  "// Write getScore(name, callback) here.",
];

const SCORES_CALLS = [
  "",
  'getScore("ada", (score) => console.log(`Ada scored ${score}`));',
  'getScore("bo", (score) => console.log(`Bo scored ${score}`));',
  'console.log("Asking for scores...");',
];

const getScore = (body: string[]) =>
  js(...SCORES_HEAD, "function getScore(name, callback) {", ...body, "}", ...SCORES_CALLS);

const teaSteps = (param: string, call: string) =>
  js(
    `function step(label, ms, ${param}) {`,
    "  setTimeout(() => {",
    "    console.log(label);",
    `    ${call};`,
    "  }, ms);",
    "}",
    "",
    'step("Boil the water", 300, () => {',
    '  step("Add the tea", 100, () => {',
    '    step("Pour", 200, () => {',
    '      console.log("Tea is served");',
    "    });",
    "  });",
    "});",
  );

export default defineLesson({
  slug: "timers-and-callbacks",
  track: "async",
  title: "Timers and callbacks",
  summary:
    "Pass data to timer callbacks, write your own functions that deliver results through a callback, and see why long chains of nested callbacks get hard to follow.",
  minutes: 25,
  access: "pro",
  concepts: ["timers", "set-timeout", "callbacks", "asynchronous", "nested-callbacks"],
  glossary: ["timer", "callback", "nested-callbacks"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-callbacks-run-later.mdx"),
      example: {
        files: {
          "main.js": js(
            "function announce(stop) {",
            "  console.log(`Next stop: ${stop}`);",
            "}",
            "",
            'setTimeout(() => announce("Harbour"), 400);',
            'setTimeout(announce, 200, "Market");',
            'console.log("Doors closing");',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "nested-timer-order",
        type: "predict",
        prompt:
          "Read the program and type the five letters in the order they are printed, one per line. One timer sets another timer when it runs.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": NESTED_TIMERS },
        solution: { "main.js": NESTED_TIMERS },
        answer: "E\nD\nA\nB\nC",
        wrongAnswer: "E\nD\nA\nC\nB",
        hints: [
          "Start with the line that is not inside any timer. Then sort the timers by when they are due.",
          "The inner timer is set when `A` prints, at about 100 ms, so it is due at about 100 + 0 ms, still before the 150 ms timer. See the section on callbacks that run later and [timer](/reference/timer).",
          "E\nD\n_\n_\nC",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "remind-later",
        type: "code",
        prompt:
          "Write `remind(message, ms)`. It should wait `ms` milliseconds, then print `Reminder: ` followed by the message. The calls are already written, so the console should show `Reminders set` first, then the water reminder, then the stretch reminder.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": js("// Write remind(message, ms) here.", "", ...REMIND_CALLS) },
        solution: {
          "main.js": remind([
            "  setTimeout(() => {",
            "    console.log(`Reminder: ${message}`);",
            "  }, ms);",
          ]),
        },
        wrongExample: { "main.js": remind(["  console.log(`Reminder: ${message}`);"]) },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Reminders set\nReminder: drink water\nReminder: stretch",
            message:
              "The script's own line should print first, then each reminder once its time is up, shortest wait first.",
          },
        ],
        hints: [
          "`remind` should not print anything itself. It should ask a timer to print later.",
          "Pass `setTimeout` an arrow function that prints the reminder, and `ms` as the delay. The arrow function can use `message` because it remembers it. See the section on callbacks that run later and [callback](/reference/callback).",
          "function remind(message, ms) {\n  setTimeout(() => {\n    console.log(`Reminder: ${_______}`);\n  }, __);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-callback-style.mdx"),
      example: {
        files: {
          "main.js": js(
            "function bake(item, ms, done) {",
            "  setTimeout(() => {",
            "    console.log(`${item} baked`);",
            "    done(item);",
            "  }, ms);",
            "}",
            "",
            'bake("bread", 300, (first) => {',
            '  bake("rolls", 200, (second) => {',
            "    console.log(`Shop stocked with ${first} and ${second}`);",
            "  });",
            "});",
            'console.log("Oven on");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "roll-die",
        type: "fix",
        prompt:
          "`rollDie` waits half a second, then should hand the roll to its callback, so the program prints `You rolled 4`. Nothing is printed at all. Find the bug and fix it.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": rollDie("return roll;") },
        solution: { "main.js": rollDie("callback(roll);") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "You rolled 4",
            message: "Once the die has stopped, the program should print the roll.",
          },
        ],
        hints: [
          "Where does the `return` inside the timer's callback send the roll? Who receives it?",
          "A value returned from a timer's callback goes back to the event loop, which ignores it. A callback-style function delivers its result by calling the callback it was given. See the section on callback-style functions and [callback](/reference/callback).",
          "    ________(roll);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "get-score",
        type: "code",
        prompt:
          "`getScore` pretends to ask a server for a player's score. Write `getScore(name, callback)` so that, after 200 milliseconds, it calls `callback` with the score stored under `name` in `scores`. The calls below should print the asking line first, then Ada's score, then Bo's.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": js(...SCORES_HEAD, "", ...SCORES_CALLS) },
        solution: {
          "main.js": getScore([
            "  setTimeout(() => {",
            "    callback(scores[name]);",
            "  }, 200);",
          ]),
        },
        wrongExample: { "main.js": getScore(["  callback(scores[name]);"]) },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Asking for scores...\nAda scored 42\nBo scored 17",
            message:
              "The asking line should print first; each score should arrive later, through the callback.",
          },
        ],
        hints: [
          "The score should not be handed over straight away. What makes a callback run later?",
          "Inside `getScore`, set a 200 ms timer whose function calls `callback` with the score. Read the score with bracket notation, because the name is in a variable. See the section on callback-style functions and [callback](/reference/callback).",
          "function getScore(name, callback) {\n  setTimeout(() => {\n    ________(scores[____]);\n  }, 200);\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tea-steps",
        type: "blanks",
        prompt:
          "`step` prints its label after a delay and then starts the next step. Fill in the blanks so the four lines print in the order they are written, even though `Add the tea` has the shortest delay.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": teaSteps("{{param}}", "{{call}}") },
        solution: { "main.js": teaSteps("next", "next()") },
        blanks: [
          { id: "param", answer: "next" },
          { id: "call", answer: "next()" },
        ],
        wrongExample: { "main.js": teaSteps("next", "next") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Boil the water\nAdd the tea\nPour\nTea is served",
            message:
              "Every step should print in the written order, each one only after the step before has finished, ending with the served line.",
          },
        ],
        hints: [
          "`step` receives the next step as its third argument. What must it do with it after printing?",
          "A callback only runs when someone calls it, with brackets. Name the third parameter, then call it inside the timer, after the label is printed. See the section on callback-style functions and [nested callbacks](/reference/nested-callbacks).",
          "function step(label, ms, ____) {\n  setTimeout(() => {\n    console.log(label);\n    ____();\n  }, ms);\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "robot-steps",
        type: "order",
        prompt:
          "Arrange the lines into a program where a robot goes `forward`, then does a `turn`, then gives a `beep`, each step starting only after the one before has finished. At the end it prints `finished`.",
        mode: "console",
        fakeClock: true,
        lines: [
          "function doStep(label, done) {",
          "  setTimeout(() => {",
          "    console.log(label);",
          "    done();",
          "  }, 100);",
          "} // end doStep",
          'doStep("forward", () => {',
          '  doStep("turn", () => {',
          '    doStep("beep", () => console.log("finished"));',
          "  }); // end turn",
          "}); // end forward",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          [6, 7, 8, 9, 10, 0, 1, 2, 3, 4, 5],
        ],
        wrongOrder: [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 10],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "forward\nturn\nbeep\nfinished",
            message:
              "The robot should go forward, turn and beep in that order, then print finished.",
          },
        ],
        hints: [
          "Build `doStep` first: a timer whose callback prints the label and then starts whatever comes next.",
          "Inside the timer, print the label before calling `done`, or the next step starts first. Each later step goes inside the callback of the one before. See the section on callback-style functions and [nested callbacks](/reference/nested-callbacks).",
          'function doStep(label, done) {\n  setTimeout(() => {\n    console.log(label);\n    done();\n  }, 100);\n} // end doStep\ndoStep("forward", () => {\n  // turn, and inside it beep\n}); // end forward',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "called-too-soon",
      prompt: 'What goes wrong in `setTimeout(greet("Ada"), 500);`?',
      options: [
        {
          id: "a",
          text: "greet runs straight away, and setTimeout receives its return value instead of a function",
          explanation:
            "Right. The brackets call greet now. In Hoist, setTimeout then stops with a TypeError because it needs a function.",
        },
        {
          id: "b",
          text: "Nothing: greet runs after half a second",
          explanation: 'No. greet("Ada") is a call, and calls happen where they are written.',
        },
        {
          id: "c",
          text: "The delay must come first",
          explanation: "No. The function comes first and the delay second.",
        },
        {
          id: "d",
          text: "greet runs twice, now and later",
          explanation: "No. It runs once, now. Nothing is left to run later.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pass-data",
      prompt: "Which line greets Ada after half a second?",
      options: [
        {
          id: "a",
          text: '`setTimeout(500, () => greet("Ada"));`',
          explanation: "No. The function goes first and the delay second.",
        },
        {
          id: "b",
          text: '`setTimeout(() => greet("Ada"), 500);`',
          explanation:
            "Right. The arrow function is called later, and it makes the call with the data.",
        },
        {
          id: "c",
          text: '`setTimeout(greet, "Ada", 500);`',
          explanation: 'No. Extra arguments come after the delay, so this uses "Ada" as the delay.',
        },
        {
          id: "d",
          text: '`setTimeout(greet("Ada"), 500);`',
          explanation: "No. This calls greet straight away.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "why-no-return",
      prompt:
        "Why can't `getScore(name)` simply `return` a score that arrives 200 ms later from inside a timer?",
      options: [
        {
          id: "a",
          text: "getScore has already returned by the time the timer fires",
          explanation:
            "Right. A return inside the timer's callback goes to the event loop. The caller needs a callback (or, next lesson, a promise).",
        },
        {
          id: "b",
          text: "Functions cannot return numbers",
          explanation: "No. They can; the problem is when the value exists.",
        },
        {
          id: "c",
          text: "return pauses the function until the timer fires",
          explanation: "No. JavaScript never pauses a function to wait for a timer.",
        },
        {
          id: "d",
          text: "It can, as long as the delay is 0",
          explanation: "No. A delay of 0 still runs the callback after getScore has returned.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nesting-problem",
      prompt: "Why are long chains of nested callbacks a problem?",
      options: [
        {
          id: "a",
          text: "They run slower than other code",
          explanation: "No. Speed is the same; readability is the issue.",
        },
        {
          id: "b",
          text: "JavaScript limits callbacks to three levels",
          explanation: "No. There is no such limit.",
        },
        {
          id: "c",
          text: "Each step adds a level, so the code drifts right and errors must be handled at every level",
          explanation:
            "Right. The steps are hard to read in order, and a forgotten callback silently stops the sequence.",
        },
        {
          id: "d",
          text: "The steps run in a random order",
          explanation: "No. Nesting is what makes them run in order; it is just hard to read.",
        },
      ],
      correct: ["c"],
    },
    {
      id: "forgotten-callback",
      prompt:
        "A callback-style function finishes its work but never calls its callback. What happens?",
      options: [
        {
          id: "a",
          text: "JavaScript reports an error",
          explanation: "No. Not calling a function is not an error, so nothing tells you.",
        },
        {
          id: "b",
          text: "Nothing more happens: the code waiting for the result never runs",
          explanation: "Right. The sequence just stops, which is why this bug is hard to spot.",
        },
        {
          id: "c",
          text: "The callback runs anyway when the function returns",
          explanation: "No. A callback runs only when some code calls it.",
        },
        {
          id: "d",
          text: "The event loop calls it after a delay",
          explanation: "No. The event loop only runs what was queued, and nothing was.",
        },
      ],
      correct: ["b"],
    },
  ],
});
