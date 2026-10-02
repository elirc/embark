import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const ID_MAKER_TAIL = [
  '    return {{label}} + "-" + next;',
  "  };",
  "}",
  "",
  'const ticket = makeIdMaker("T");',
  'const order = makeIdMaker("ORD");',
  "console.log(ticket());",
  "console.log(ticket());",
  "console.log(order());",
];

const idMaker = (step: string, label: string) =>
  js(
    "function makeIdMaker(prefix) {",
    "  let next = 0;",
    "  return () => {",
    `    next = ${step};`,
    ...ID_MAKER_TAIL.map((line) => line.replace("{{label}}", label)),
  );

const WALLET_CALLS = ["", "const wallet = makeWallet(20);", "const other = makeWallet(50);"];

const TALLY_TAIL = ["const tally = makeTally();", "tally();", "tally();", "console.log(tally());"];

export default defineLesson({
  slug: "closures",
  track: "functions",
  title: "Closures",
  summary:
    "See how a function remembers the variables around it, and use closures to build functions to order and to keep private state.",
  minutes: 25,
  access: "pro",
  concepts: ["functions", "closures", "scope", "private-state", "higher-order-functions"],
  glossary: ["closure", "state"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-functions-remember.mdx"),
      example: {
        files: {
          "main.js": js(
            "function makeAdder(amount) {",
            "  return (n) => n + amount;",
            "}",
            "const addTwo = makeAdder(2);",
            "const addTen = makeAdder(10);",
            "console.log(addTwo(5));",
            "console.log(addTen(5));",
            "console.log(addTwo(100));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "greeting-maker",
        type: "code",
        prompt:
          'Write `makeGreeting(greeting)`. It should return a new function that takes a `name` and returns the greeting, a comma, a space, the name and an exclamation mark. So `hello("Ada")` returns `Hello, Ada!` and `welcome("Bo")` returns `Welcome back, Bo!`.',
        mode: "console",
        starter: {
          "main.js": js(
            "// Write makeGreeting(greeting) here.",
            "",
            "",
            'const hello = makeGreeting("Hello");',
            'const welcome = makeGreeting("Welcome back");',
            'console.log(hello("Ada"));',
            'console.log(welcome("Bo"));',
          ),
        },
        solution: {
          "main.js": js(
            "// Write makeGreeting(greeting) here.",
            "function makeGreeting(greeting) {",
            "  return (name) => `${greeting}, ${name}!`;",
            "}",
            "",
            'const hello = makeGreeting("Hello");',
            'const welcome = makeGreeting("Welcome back");',
            'console.log(hello("Ada"));',
            'console.log(welcome("Bo"));',
          ),
        },
        wrongExample: {
          "main.js": js(
            "function makeGreeting(greeting) {",
            "  return (name) => `Hello, ${name}!`;",
            "}",
            "",
            'const hello = makeGreeting("Hello");',
            'const welcome = makeGreeting("Welcome back");',
            'console.log(hello("Ada"));',
            'console.log(welcome("Bo"));',
          ),
        },
        checks: [
          {
            type: "call",
            fn: "hello",
            args: ["Ada"],
            expected: "Hello, Ada!",
            message:
              "hello, made with the greeting Hello, should return that greeting with the name.",
          },
          {
            type: "call",
            fn: "welcome",
            args: ["Chen"],
            expected: "Welcome back, Chen!",
            message: "Each function makeGreeting returns should use the greeting it was made with.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Hello, Ada!\nWelcome back, Bo!",
            message: "The console should show the two greetings from the bottom of the file.",
          },
        ],
        hints: [
          "`makeGreeting` does not greet anyone itself. It returns a function that does.",
          "Return an arrow function with a `name` parameter. Inside it, `greeting` is still visible, because the arrow function closes over it. A template literal joins the pieces. See the section on functions that remember and [closure](/reference/closure).",
          "function makeGreeting(greeting) {\n  return (name) => `${________}, ${____}!`;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-private-state.mdx"),
      example: {
        files: {
          "main.js": js(
            "function makeCounter() {",
            "  let count = 0;",
            "  return () => {",
            "    count = count + 1;",
            "    return count;",
            "  };",
            "}",
            "const counter = makeCounter();",
            "console.log(counter());",
            "console.log(counter());",
            "console.log(counter());",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-countdown-maker",
        type: "order",
        prompt:
          "Arrange the lines into a program that builds a countdown maker and prints `1`. `makeCountdown(start)` keeps a private `left` that goes down by one on every call. Indent each line to show which block it belongs to. One line is not needed.",
        mode: "console",
        lines: [
          "function makeCountdown(start) {",
          "  let left = start;",
          "  return () => {",
          "    left = left - 1;",
          "    return left;",
          "  };",
          "}",
          "const tick = makeCountdown(3);",
          "tick();",
          "console.log(tick());",
          "    left = start;",
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
        checkIndent: true,
        wrongOrder: [0, 2, 1, 3, 4, 5, 6, 7, 8, 9],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "1",
            message: "The program should print 1: the second tick after starting at 3.",
          },
        ],
        hints: [
          "Start with the maker: open the function, set up `left`, then return the inner function.",
          "The private variable is declared once, in the outer function, before the `return`. The line that resets `left` inside the inner function would undo every tick. See the section on private state and [closure](/reference/closure).",
          "function makeCountdown(start) {\n  let left = _____;\n  return () => {\n    left = ____ - 1;\n    return ____;\n  };\n}\nconst tick = makeCountdown(3);\ntick();\nconsole.log(tick());",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "two-counters-predict",
        type: "predict",
        prompt:
          "This program makes two counters with the same maker. Read it and type the three lines it prints. Then run it to check.",
        mode: "console",
        starter: {
          "main.js": js(
            "function makeCounter() {",
            "  let count = 0;",
            "  return () => {",
            "    count = count + 1;",
            "    return count;",
            "  };",
            "}",
            "const a = makeCounter();",
            "const b = makeCounter();",
            "a();",
            "a();",
            "console.log(a());",
            "console.log(b());",
            "console.log(a());",
          ),
        },
        solution: {
          "main.js": js(
            "function makeCounter() {",
            "  let count = 0;",
            "  return () => {",
            "    count = count + 1;",
            "    return count;",
            "  };",
            "}",
            "const a = makeCounter();",
            "const b = makeCounter();",
            "a();",
            "a();",
            "console.log(a());",
            "console.log(b());",
            "console.log(a());",
          ),
        },
        answer: "3\n1\n4",
        wrongAnswer: "3\n4\n5",
        hints: [
          "Count how many times `a` has been called before each line prints. Then do the same for `b`.",
          "Each call of `makeCounter()` creates its own `count`. `a` and `b` close over different variables. See the section on private state and [state](/reference/state).",
          "3\n_\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tally-resets",
        type: "fix",
        prompt:
          "`makeTally` should make a function that counts how many times it has been called. After three calls the program should print `3`, but it prints `1`. Fix the bug by moving one line.",
        mode: "console",
        starter: {
          "main.js": js(
            "function makeTally() {",
            "  return () => {",
            "    let total = 0;",
            "    total = total + 1;",
            "    return total;",
            "  };",
            "}",
            ...TALLY_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function makeTally() {",
            "  let total = 0;",
            "  return () => {",
            "    total = total + 1;",
            "    return total;",
            "  };",
            "}",
            ...TALLY_TAIL,
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3",
            message: "The program should print how many times tally has been called: three.",
          },
          {
            type: "call",
            fn: "tally",
            args: [],
            expected: 4,
            message: "Each call to tally should give back one more than the call before.",
          },
        ],
        hints: [
          "Which line runs again on every call to `tally`, and what does it do to `total`?",
          "State that must survive between calls belongs in the outer function, which runs once. The inner function should only update it. See the section on private state and [closure](/reference/closure).",
          "function makeTally() {\n  let total = _;\n  return () => {\n    total = total + 1;\n    return total;\n  };\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "id-maker",
        type: "blanks",
        prompt:
          "`makeIdMaker(prefix)` returns a function that hands out ids such as `T-1`, `T-2`, `T-3`. Each maker keeps its own private `next`. Fill in the blanks so the program prints `T-1`, `T-2` and `ORD-1`.",
        mode: "console",
        starter: {
          "main.js": idMaker("{{step}}", "{{label}}"),
        },
        solution: {
          "main.js": idMaker("next + 1", "prefix"),
        },
        blanks: [
          { id: "step", answer: "next + 1", accept: ["1 + next"] },
          { id: "label", answer: "prefix" },
        ],
        wrongExample: {
          "main.js": idMaker("1", "prefix"),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "T-1\nT-2\nORD-1",
            message: "The console should show two ticket ids and then one order id.",
          },
          {
            type: "call",
            fn: "ticket",
            args: [],
            expected: "T-3",
            message: "ticket should keep counting from where it stopped.",
          },
        ],
        hints: [
          "One blank moves the private counter on. The other blank is the value the maker was given.",
          "`next` lives in the outer function, so the inner one can add one to it on every call. The prefix is a parameter of the outer function, and the inner function closes over it too. See the section on private state and [closure](/reference/closure).",
          'next = ____ + 1;\nreturn ______ + "-" + next;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "wallet",
        type: "code",
        prompt:
          "Write `makeWallet(start)`. It keeps a private balance that begins at `start`, and returns a function `spend(amount)`. If the balance is at least `amount`, `spend` takes the amount off and returns the new balance. Otherwise it changes nothing and returns `Not enough money`. Each wallet must keep its own balance. Do not call `wallet` or `other` yourself: the checker spends from them.",
        mode: "console",
        starter: {
          "main.js": js("// Write makeWallet(start) here.", "", ...WALLET_CALLS),
        },
        solution: {
          "main.js": js(
            "// Write makeWallet(start) here.",
            "function makeWallet(start) {",
            "  let balance = start;",
            "  return (amount) => {",
            "    if (balance < amount) {",
            '      return "Not enough money";',
            "    }",
            "    balance = balance - amount;",
            "    return balance;",
            "  };",
            "}",
            ...WALLET_CALLS,
          ),
        },
        wrongExample: {
          "main.js": js(
            "let balance = 0;",
            "function makeWallet(start) {",
            "  balance = start;",
            "  return (amount) => {",
            "    if (balance < amount) {",
            '      return "Not enough money";',
            "    }",
            "    balance = balance - amount;",
            "    return balance;",
            "  };",
            "}",
            ...WALLET_CALLS,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "wallet",
            args: [5],
            expected: 15,
            message: "Spending 5 from a wallet made with 20 should give back the new balance.",
          },
          {
            type: "call",
            fn: "wallet",
            args: [30],
            expected: "Not enough money",
            message:
              "Spending more than the balance should change nothing and give back the warning text.",
          },
          {
            type: "call",
            fn: "wallet",
            args: [15],
            expected: 0,
            message:
              "The balance should still be there after a refused spend, so spending the rest leaves 0.",
          },
          {
            type: "call",
            fn: "other",
            args: [10],
            expected: 40,
            message: "Each wallet should keep its own balance, so other starts with its own 50.",
          },
        ],
        hints: [
          "This is the counter pattern with a starting value and an `if`: a `let` in the outer function, and an inner function that changes it.",
          "Declare `let balance = start;` inside `makeWallet`, not at the top of the file, so every wallet gets its own. In the returned function, check the balance first and `return` the warning early. See the section on private state and [state](/reference/state).",
          'function makeWallet(start) {\n  let balance = _____;\n  return (amount) => {\n    if (balance < ______) {\n      return "Not enough money";\n    }\n    balance = balance - ______;\n    return _______;\n  };\n}',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "closures-what-is",
      prompt: "What is a closure?",
      options: [
        {
          id: "a",
          text: "A function together with the variables it remembers from where it was created",
          explanation: "Right. Those variables stay alive as long as the function does.",
        },
        {
          id: "b",
          text: "A function that has finished running",
          explanation:
            "No. A finished call is just finished. A closure is about the variables a function keeps.",
        },
        {
          id: "c",
          text: "The closing curly bracket of a function",
          explanation: "No. The name sounds like that, but it is about remembered variables.",
        },
        {
          id: "d",
          text: "A function that can only be called once",
          explanation: "No. You can call a closure as often as you like, as the counter shows.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "closures-adder-result",
      prompt:
        "With `function makeAdder(a) { return (n) => n + a; }` and `const addThree = makeAdder(3);`, what is `addThree(4)`?",
      options: [
        {
          id: "a",
          text: "`7`",
          explanation: "Right. addThree remembers a as 3 and adds it to 4.",
        },
        {
          id: "b",
          text: "`4`",
          explanation: "No. a is still 3 inside addThree, even though makeAdder has returned.",
        },
        {
          id: "c",
          text: "`NaN`",
          explanation: "No. a is not lost: the closure keeps it, so the sum works.",
        },
        {
          id: "d",
          text: "A function",
          explanation: "No. makeAdder returned a function; calling that function returns a number.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "closures-where-let-goes",
      prompt:
        "A counter maker should keep counting between calls. Where should `let count = 0;` go?",
      options: [
        {
          id: "a",
          text: "In the outer function, before it returns the inner one",
          explanation: "Right. The outer function runs once, so count is created once.",
        },
        {
          id: "b",
          text: "Inside the returned function",
          explanation: "No. Then every call creates a new count at 0, and it never gets past 1.",
        },
        {
          id: "c",
          text: "After the `return` line",
          explanation: "No. Lines after return never run.",
        },
        {
          id: "d",
          text: "It does not matter",
          explanation: "It does. Where a variable is declared decides how long it lives.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "closures-independent",
      prompt:
        "`const a = makeCounter(); const b = makeCounter();` Then `a()` is called three times. What does the first call `b()` return?",
      options: [
        {
          id: "a",
          text: "`1`",
          explanation: "Right. b has its own count, which no call to a has touched.",
        },
        {
          id: "b",
          text: "`4`",
          explanation: "No. That would happen only if both counters shared one variable.",
        },
        {
          id: "c",
          text: "`3`",
          explanation: "No. The three calls changed a's count, not b's.",
        },
        {
          id: "d",
          text: "`0`",
          explanation: "No. The counter adds one before it returns, so the first call gives 1.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "closures-private",
      prompt: "Why is the `count` inside `makeCounter` called private state?",
      options: [
        {
          id: "a",
          text: "Only the function returned by `makeCounter` can read or change it",
          explanation: "Right. Code outside cannot reach it, which protects it from mistakes.",
        },
        {
          id: "b",
          text: "It is hidden from the visualizer",
          explanation: "No. The visualizer shows it under makeCounter. Private is about scope.",
        },
        {
          id: "c",
          text: "It cannot change",
          explanation: "No. It changes on every call. Only who can change it is limited.",
        },
        {
          id: "d",
          text: "It uses a special keyword called private",
          explanation:
            "No. Plain let is enough. Privacy comes from where the variable is declared.",
        },
      ],
      correct: ["a"],
    },
  ],
});
