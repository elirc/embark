import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const LABEL_TAIL = [
  "",
  'const shirt = { name: "Shirt", size: "M", label };',
  'const hat = { name: "Hat", size: "L", label };',
  "console.log(shirt.label());",
  "console.log(hat.label());",
];

const label = (who: string) =>
  js(
    "// Write label() here.",
    "function label() {",
    `  return \`\${${who}.name} (\${${who}.size})\`;`,
    "}",
    ...LABEL_TAIL,
  );

const LAMP = js(
  "const lamp = {",
  '  room: "hall",',
  "  describe() {",
  "    return `Lamp in the ${this.room}`;",
  "  },",
  "};",
  "console.log(lamp.describe());",
  "const describe = lamp.describe;",
  'console.log("Copied the method");',
  "console.log(describe());",
);
const LAMP_OUTPUT =
  "Lamp in the hall\nCopied the method\nTypeError: Cannot read properties of undefined (reading 'room')";

const board = (loop: string) =>
  js(
    "const board = {",
    "  points: 0,",
    "  score(n) {",
    "    this.points = this.points + n;",
    "  },",
    "};",
    "",
    "const rounds = [3, 5, 2];",
    loop,
    "console.log(`Points: ${board.points}`);",
  );

const PLANETS_HEAD = [
  "function summary(unit) {",
  "  return `${this.name}: ${this.distance} ${unit}`;",
  "}",
  'const mars = { name: "Mars", distance: 228 };',
  'const venus = { name: "Venus", distance: 108 };',
  "",
  "// Print both summaries here.",
];

const stopwatch = (method: string, target: string) =>
  js(
    "const stopwatch = {",
    "  seconds: 0,",
    "  tick() {",
    "    this.seconds = this.seconds + 1;",
    "  },",
    "};",
    "",
    `const tick = stopwatch.tick.${method}(${target});`,
    "tick();",
    "tick();",
    "tick();",
    "console.log(`${stopwatch.seconds} seconds`);",
  );

export default defineLesson({
  slug: "this",
  track: "objects-and-classes",
  title: "this and how it is set",
  summary:
    "Work out what `this` means from the way a function is called, keep it when you pass a method as a callback, and set it yourself with call, apply and bind.",
  minutes: 25,
  access: "pro",
  concepts: ["this", "methods", "strict-mode", "callbacks", "arrow-functions", "call-apply-bind"],
  glossary: ["this", "strict-mode", "call-apply-bind"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-set-by-the-call.mdx"),
      example: {
        files: {
          "main.js": js(
            "function describe() {",
            "  const who = this;",
            "  return `${who.name} has ${who.legs} legs`;",
            "}",
            "",
            'const spider = { name: "Spider", legs: 8, describe };',
            'const ant = { name: "Ant", legs: 6, describe };',
            "console.log(spider.describe());",
            "console.log(ant.describe());",
            "",
            "function whoIsThis() {",
            "  const who = this;",
            "  return who;",
            "}",
            "console.log(whoIsThis());",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shared-label",
        type: "code",
        prompt:
          "Two objects share one function as their `label` method. Write the function `label()` so that it returns the name and the size of whichever object it is called on, like `Shirt (M)`. The program should then print `Shirt (M)` and `Hat (L)`. Use `this`, not the name of either object.",
        mode: "console",
        starter: { "main.js": js("// Write label() here.", ...LABEL_TAIL) },
        solution: { "main.js": label("this") },
        wrongExample: { "main.js": label("shirt") },
        checks: [
          {
            type: "call",
            fn: "shirt.label",
            args: [],
            expected: "Shirt (M)",
            message: "Called on the shirt, label should give the shirt's name and size.",
          },
          {
            type: "call",
            fn: "hat.label",
            args: [],
            expected: "Hat (L)",
            message:
              "Called on the hat, the same function should give the hat's name and size, so it must read them from the object it was called on.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Shirt (M)\nHat (L)",
            message: "The console should show one label per line, the shirt first.",
          },
        ],
        hints: [
          "The function needs to work for both objects, so it cannot name either of them.",
          "In a method call, `this` is the object before the dot, so `this.name` is the name of whichever object the call was on. See the section on how `this` is set by the call and [this keyword](/reference/this).",
          "function label() {\n  return `${____.name} (${____.size})`;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "copied-method",
        type: "predict",
        prompt:
          "This program calls a method, then copies it into a variable and calls the copy. Choose what the program prints in Hoist. Then run it to check.",
        mode: "console",
        starter: { "main.js": LAMP },
        solution: { "main.js": LAMP },
        answer: LAMP_OUTPUT,
        answerMode: "choose",
        options: [
          "Lamp in the hall\nCopied the method\nLamp in the hall",
          LAMP_OUTPUT,
          "Lamp in the hall\nCopied the method\nLamp in the undefined",
          "Lamp in the hall\nTypeError: Cannot read properties of undefined (reading 'room')",
        ],
        wrongAnswer: "Lamp in the hall\nCopied the method\nLamp in the hall",
        hints: [
          "The first call has a dot. Does the last call have one?",
          "`this` is set by how the function is called. `describe()` is a plain call, so in a module `this` is `undefined`, and reading a property of `undefined` stops the program with a TypeError. Copying the method does not run it. See the section on how `this` is set by the call and [strict mode](/reference/strict-mode).",
          "Lamp in the hall\nCopied the method\nTypeError: Cannot read properties of _________ (reading '____')",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-callbacks-and-arrows.mdx"),
      example: {
        files: {
          "main.js": js(
            "const tally = {",
            "  total: 0,",
            "  add(n) {",
            "    this.total = this.total + n;",
            "  },",
            "  addAll(numbers) {",
            "    numbers.forEach((n) => this.add(n));",
            "  },",
            "};",
            "",
            "tally.addAll([2, 3]);",
            "[4, 5].forEach((n) => tally.add(n));",
            "console.log(tally.total);",
            "",
            "// Try it: change the [4, 5] line to",
            "// [4, 5].forEach(tally.add);",
            "// and run again to see the lost this.",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lost-score",
        type: "fix",
        prompt:
          "The scoreboard should add up three rounds and print `Points: 10`. Instead the program stops with `TypeError: Cannot read properties of undefined (reading 'points')`. Fix the line that passes the method to `forEach`, so that each round is scored on `board`. Leave the `board` object as it is.",
        mode: "console",
        starter: { "main.js": board("rounds.forEach(board.score);") },
        solution: { "main.js": board("rounds.forEach((n) => board.score(n));") },
        wrongExample: { "main.js": board("rounds.forEach((n) => board.score);") },
        checks: [
          {
            type: "value",
            name: "board.points",
            expected: 10,
            message: "After the loop, board.points should hold the sum of all three rounds.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Points: 10",
            message: "The console should show the total points after the three rounds.",
          },
        ],
        hints: [
          "Read `board.score` without brackets: what does `forEach` really receive, and how will it call it?",
          "`forEach` calls the function plainly, so `this` is `undefined` inside `score`. Wrap the call in an arrow function so the method is still called with `board.` in front, or hand over `board.score.bind(board)`. See the section on callbacks and arrows and [callback](/reference/callback).",
          "rounds.forEach((n) => _____.score(_));",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-call-apply-bind.mdx"),
      example: {
        files: {
          "main.js": js(
            "function greet(greeting, mark) {",
            "  return `${greeting}, ${this.name}${mark}`;",
            "}",
            'const ada = { name: "Ada" };',
            'const lin = { name: "Lin" };',
            "",
            'console.log(greet.call(ada, "Hello", "!"));',
            'console.log(greet.apply(lin, ["Hi", "?"]));',
            "",
            "const greetLin = greet.bind(lin);",
            'console.log(greetLin("Welcome", "."));',
            'console.log(greetLin.call(ada, "Hey", "!"));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "planet-summary",
        type: "code",
        prompt:
          "`summary(unit)` reads `this.name` and `this.distance`, but it is not a method of either planet. Use `call` to run it once on `mars` and once on `venus`, with the unit `million km`, and print each result. The console should show `Mars: 228 million km`, then `Venus: 108 million km`.",
        mode: "console",
        starter: { "main.js": js(...PLANETS_HEAD) },
        solution: {
          "main.js": js(
            ...PLANETS_HEAD,
            'console.log(summary.call(mars, "million km"));',
            'console.log(summary.call(venus, "million km"));',
          ),
        },
        wrongExample: {
          "main.js": js(
            ...PLANETS_HEAD,
            'console.log(summary.call("million km", mars));',
            'console.log(summary.call("million km", venus));',
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Mars: 228 million km\nVenus: 108 million km",
            message: "The console should show the summary of Mars, then the summary of Venus.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "call", object: "summary" },
            message: "Run summary with its call method, so that you choose what this is.",
          },
        ],
        hints: [
          "`summary` needs to know which planet it is about. How do you give a function its `this` when it is not a method?",
          "`fn.call(obj, arg)` runs `fn` with `this` set to `obj`. The object comes first, then the arguments. See the section on call, apply and bind and [call, apply and bind](/reference/call-apply-bind).",
          'console.log(summary.call(____, "million km"));\nconsole.log(summary.call(_____, "million km"));',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bound-tick",
        type: "blanks",
        prompt:
          "`tick` should be a function that always ticks the stopwatch, even though it is called plainly. Fill in the blanks so that `this` is fixed to `stopwatch` for good, and the program prints `3 seconds`.",
        mode: "console",
        starter: { "main.js": stopwatch("{{method}}", "{{target}}") },
        solution: { "main.js": stopwatch("bind", "stopwatch") },
        blanks: [
          { id: "method", answer: "bind" },
          { id: "target", answer: "stopwatch" },
        ],
        wrongExample: { "main.js": stopwatch("call", "stopwatch") },
        checks: [
          {
            type: "value",
            name: "stopwatch.seconds",
            expected: 3,
            message: "After three calls to tick, the stopwatch should have counted 3 seconds.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "3 seconds",
            message: "The console should show how many seconds the stopwatch counted.",
          },
        ],
        hints: [
          "You need a new function to call later, not a call right now. Which of the three methods gives back a function?",
          "`call` runs the function immediately and gives back its result. `bind(obj)` gives back a new function whose `this` is always `obj`. See the section on call, apply and bind and [call, apply and bind](/reference/call-apply-bind).",
          "const tick = stopwatch.tick.____(_________);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "this-plain-call",
      prompt:
        "In a Hoist program, `const show = gadget.show;` is followed by `show();`. What is `this` inside `show` during that call?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation:
            "Right. show() is a plain call with no object before the dot, and modules use strict mode, so this is undefined.",
        },
        {
          id: "b",
          text: "`gadget`",
          explanation:
            "No. Copying the method into a variable leaves the object behind. this comes from the call, and the call has no dot.",
        },
        {
          id: "c",
          text: "The `show` function itself",
          explanation: "No. A function is never its own this just because it is called.",
        },
        {
          id: "d",
          text: "The browser's `window` object",
          explanation:
            "No. That only happens in old scripts without strict mode. Modules always use strict mode.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "this-same-function",
      prompt:
        "The same function is stored as a method on `a` and on `b`. What decides what `this` is when it runs?",
      options: [
        {
          id: "a",
          text: "The way it is called: `a.f()` or `b.f()`",
          explanation:
            "Right. this is worked out again for every call, from the object before the dot.",
        },
        {
          id: "b",
          text: "The object it was first stored on",
          explanation: "No. Where a function was written or first stored does not matter for this.",
        },
        {
          id: "c",
          text: "The last object that was created",
          explanation: "No. this does not depend on the order objects were made in.",
        },
        {
          id: "d",
          text: "Nothing: two objects cannot share one function",
          explanation: "No. A function is a value, so any number of objects can hold it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "this-arrow",
      prompt: "What is `this` inside an arrow function?",
      options: [
        {
          id: "a",
          text: "The `this` of the code around the arrow",
          explanation:
            "Right. Arrows have no this of their own, which is why they work well as callbacks inside methods.",
        },
        {
          id: "b",
          text: "The object the arrow is called on",
          explanation:
            "No. That is the rule for ordinary functions. An arrow ignores how it is called.",
        },
        {
          id: "c",
          text: "Whatever you pass to `bind`",
          explanation: "No. bind, call and apply cannot change this for an arrow function.",
        },
        {
          id: "d",
          text: "Always `undefined`",
          explanation:
            "No. It is undefined only when the surrounding code's this is undefined, such as at the top of a module.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "this-call-vs-bind",
      prompt: "What is the difference between `fn.call(obj)` and `fn.bind(obj)`?",
      options: [
        {
          id: "a",
          text: "`call` runs `fn` now; `bind` gives back a new function to run later",
          explanation:
            "Right. Both set this to obj, but only call runs the function straight away.",
        },
        {
          id: "b",
          text: "`call` takes an array of arguments; `bind` takes them one by one",
          explanation: "No. That describes apply, which takes the arguments as an array.",
        },
        {
          id: "c",
          text: "There is none; they are two names for one method",
          explanation: "No. bind returns a function and calls nothing; call returns fn's result.",
        },
        {
          id: "d",
          text: "`bind` changes `fn` itself so that it always uses `obj`",
          explanation:
            "No. fn is unchanged; bind makes a new function and leaves the old one alone.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "this-timer-callback",
      prompt:
        "`setTimeout(alarm.ring, 1000)` fails because `this` is lost inside `ring`. Which line fixes it?",
      options: [
        {
          id: "a",
          text: "`setTimeout(() => alarm.ring(), 1000)`",
          explanation:
            "Right. The arrow calls ring with alarm before the dot, so this is alarm again.",
        },
        {
          id: "b",
          text: "`setTimeout(alarm.ring(), 1000)`",
          explanation:
            "No. That rings straight away and passes ring's result, not a function, to setTimeout.",
        },
        {
          id: "c",
          text: "`setTimeout(ring, 1000)`",
          explanation:
            "No. There is no variable called ring, and a plain call would lose this anyway.",
        },
        {
          id: "d",
          text: "`setTimeout(alarm.ring.call(alarm), 1000)`",
          explanation:
            "No. call runs ring immediately, so setTimeout receives its result instead of a function.",
        },
      ],
      correct: ["a"],
    },
  ],
});
