import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const KETTLE = js(
  "function brew() {",
  '  console.log("brew");',
  "}",
  "",
  'setTimeout(() => console.log("pour"), 0);',
  'console.log("boil");',
  "brew();",
  'setTimeout(() => console.log("sip"), 0);',
  'console.log("wait");',
);

const SHOP_TAIL = ['console.log("Open the doors");', 'console.log("Serve customers");'];

const QUEUES = (timer: string, micro: string) =>
  js(
    'console.log("A: script");',
    `${timer}(() => console.log("D: task"), 0);`,
    `${micro}(() => console.log("C: microtask"));`,
    'console.log("B: script");',
  );

const LOGGERS_CALLS = ["", 'logLater("timer");', 'logSoon("microtask");', 'console.log("script");'];

const loggers = (soon: string) =>
  js(
    "// Write logLater(message) and logSoon(message) here.",
    "function logLater(message) {",
    "  setTimeout(() => console.log(message), 0);",
    "}",
    "",
    "function logSoon(message) {",
    `  ${soon}`,
    "}",
    ...LOGGERS_CALLS,
  );

const forecast = (body: string[], after: string[]) =>
  js(
    'let forecast = "unknown";',
    "",
    "setTimeout(() => {",
    '  forecast = "sunny";',
    ...body,
    "}, 0);",
    "",
    ...after,
  );

export default defineLesson({
  slug: "call-stack-and-event-loop",
  track: "async",
  title: "Call stack and event loop",
  summary:
    "See why JavaScript runs one thing at a time, and how the call stack, the task queue and the microtask queue decide what runs next.",
  minutes: 25,
  access: "pro",
  concepts: [
    "call-stack",
    "event-loop",
    "task-queue",
    "microtask-queue",
    "synchronous",
    "asynchronous",
  ],
  glossary: [
    "call-stack",
    "synchronous",
    "asynchronous",
    "task-queue",
    "event-loop",
    "microtask-queue",
    "promise",
    "promise-then",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-one-thing-at-a-time.mdx"),
      example: {
        files: {
          "main.js": js(
            "function greet(name) {",
            "  console.log(`Hello, ${name}`);",
            "}",
            "",
            'console.log("Script starts");',
            "setTimeout(() => {",
            '  greet("timer");',
            "}, 0);",
            'greet("script");',
            'console.log("Script ends");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "kettle-order",
        type: "predict",
        answerMode: "choose",
        prompt:
          "Read the program and choose what it prints. Watch which lines run as part of the script and which ones wait in the task queue.",
        mode: "console",
        starter: { "main.js": KETTLE },
        solution: { "main.js": KETTLE },
        answer: "boil\nbrew\nwait\npour\nsip",
        options: [
          "pour\nboil\nbrew\nsip\nwait",
          "boil\nbrew\npour\nwait\nsip",
          "boil\nbrew\nwait\npour\nsip",
          "boil\nbrew\nwait\nsip\npour",
        ],
        wrongAnswer: "pour\nboil\nbrew\nsip\nwait",
        hints: [
          "Which lines are part of the script itself, and which are handed to `setTimeout` for later?",
          "Timer functions wait in the task queue until the script has finished, even with a delay of 0. Then they run in the order they were queued. See the section on one thing at a time and [task queue](/reference/task-queue).",
          "boil\nbrew\n____\npour\n___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tidy-up-last",
        type: "code",
        prompt:
          "The shop's script prints its jobs in the wrong order: it tidies up before it opens. Without moving any line, wrap the `Tidy up` line in a `setTimeout` with a delay of 0, so it prints after the other two.",
        mode: "console",
        starter: { "main.js": js('console.log("Tidy up");', ...SHOP_TAIL) },
        solution: {
          "main.js": js("setTimeout(() => {", '  console.log("Tidy up");', "}, 0);", ...SHOP_TAIL),
        },
        wrongExample: { "main.js": js(...SHOP_TAIL, 'console.log("Tidy up");') },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Open the doors\nServe customers\nTidy up",
            message: "The shop should open, then serve, and only then tidy up.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "setTimeout" },
            message: "Leave the lines where they are and delay the tidy-up line with setTimeout.",
          },
        ],
        hints: [
          "The first line has to wait until the rest of the script has run. Which function schedules code for later?",
          "`setTimeout(() => { ... }, 0)` puts the function in the task queue, and it runs once the script has finished. Pass a function, not a call. See the section on one thing at a time and [event loop](/reference/event-loop).",
          'setTimeout(() => {\n  console.log("Tidy up");\n}, _);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-two-queues.mdx"),
      example: {
        files: {
          "main.js": js(
            'console.log("1: script starts");',
            "",
            "setTimeout(() => {",
            '  console.log("4: timer, from the task queue");',
            "}, 0);",
            "",
            'Promise.resolve("ready").then((value) => {',
            '  console.log("3: then callback, from the microtask queue:", value);',
            "});",
            "",
            'console.log("2: script ends");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fill-the-queues",
        type: "blanks",
        prompt:
          "Fill in the blanks so the program prints `A`, `B`, `C` and `D` in alphabetical order. One blank needs the task queue, the other the microtask queue.",
        mode: "console",
        starter: { "main.js": QUEUES("{{timer}}", "{{micro}}") },
        solution: { "main.js": QUEUES("setTimeout", "queueMicrotask") },
        blanks: [
          { id: "timer", answer: "setTimeout" },
          { id: "micro", answer: "queueMicrotask", accept: ["Promise.resolve().then"] },
        ],
        wrongExample: { "main.js": QUEUES("queueMicrotask", "setTimeout") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "A: script\nB: script\nC: microtask\nD: task",
            message:
              "The two script lines should print first, then the microtask, then the task from the task queue.",
          },
        ],
        hints: [
          "`D` must come last of all, and `C` must come straight after the script ends.",
          "Timers wait in the task queue; `queueMicrotask` waits in the microtask queue, which empties first. See the section on two queues and [microtask queue](/reference/microtask-queue).",
          'console.log("A: script");\nset_____(() => console.log("D: task"), 0);\nqueue_____(() => console.log("C: microtask"));\nconsole.log("B: script");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "log-later-log-soon",
        type: "code",
        prompt:
          "Write two functions. `logLater(message)` prints the message from the task queue, using `setTimeout` with a delay of 0. `logSoon(message)` prints it from the microtask queue, using `queueMicrotask` or `Promise.resolve().then`. The calls at the bottom should then print `script`, `microtask` and `timer`, in that order.",
        mode: "console",
        starter: {
          "main.js": js(
            "// Write logLater(message) and logSoon(message) here.",
            "",
            ...LOGGERS_CALLS,
          ),
        },
        solution: { "main.js": loggers("queueMicrotask(() => console.log(message));") },
        wrongExample: { "main.js": loggers("setTimeout(() => console.log(message), 0);") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "script\nmicrotask\ntimer",
            message:
              "The script's own line should print first, then the microtask, then the timer.",
          },
        ],
        hints: [
          "Both functions should only schedule the `console.log`, never call it straight away. They differ in which queue they use.",
          "Microtasks run as soon as the script ends, before anything in the task queue, even when the timer was set first. See the section on two queues and [microtask queue](/reference/microtask-queue).",
          "function logLater(message) {\n  setTimeout(() => console.log(message), _);\n}\n\nfunction logSoon(message) {\n  queueMicrotask(() => console.log(_______));\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "forecast-too-early",
        type: "fix",
        prompt:
          "This program should print `Today will be sunny`, but it prints `Today will be unknown`. The forecast is set inside a timer. Fix the program so the message uses the forecast after it has been set.",
        mode: "console",
        starter: { "main.js": forecast([], ["console.log(`Today will be ${forecast}`);"]) },
        solution: { "main.js": forecast(["  console.log(`Today will be ${forecast}`);"], []) },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Today will be sunny",
            message: "The program should print the forecast once it has been set, exactly once.",
          },
        ],
        hints: [
          "When does the last line run: before or after the timer's function?",
          "The script runs to its end before the timer's function leaves the task queue, so the last line still sees the first value. Code that needs the new value has to run inside the callback. See the section on one thing at a time and [asynchronous code](/reference/asynchronous).",
          'setTimeout(() => {\n  forecast = "sunny";\n  console.log(`Today will be ${________}`);\n}, 0);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "busy-loop",
        type: "choice",
        prompt:
          "A script calls `setTimeout(ring, 100)` and then runs a loop that keeps the call stack busy for 2 seconds. Choose what happens.",
        question: {
          id: "busy-loop",
          prompt: "When does `ring` run?",
          options: [
            {
              id: "a",
              text: "After 100 milliseconds, pausing the loop while it runs",
              explanation:
                "No. Nothing interrupts a running job. The timer is due after 100 ms, but its function can only wait in the task queue.",
            },
            {
              id: "b",
              text: "Straight after the loop and the rest of the script finish, about 2 seconds in",
              explanation:
                "Right. The delay is a minimum. Once the call stack is empty, the event loop takes ring from the task queue.",
            },
            {
              id: "c",
              text: "100 milliseconds after the loop finishes",
              explanation:
                "No. The 100 ms started counting when setTimeout was called, so ring is already overdue when the loop ends.",
            },
            {
              id: "d",
              text: "Never, because the loop used up its turn",
              explanation:
                "No. The timer was not cleared, so its function stays in the task queue until the stack is free.",
            },
          ],
          correct: ["b"],
        },
        hints: [
          "Can anything stop a job in the middle?",
          "The event loop only takes a job from the task queue when the call stack is empty. See the section on two queues and [event loop](/reference/event-loop).",
          "The timer is due early, but it has to wait for the ____ to finish.",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "one-at-a-time",
      prompt: 'What does "JavaScript runs one thing at a time" mean?',
      options: [
        {
          id: "a",
          text: "Only the function on top of the call stack runs; everything else waits its turn",
          explanation: "Right. There is one call stack, and only its top frame is running.",
        },
        {
          id: "b",
          text: "A program may only contain one function",
          explanation: "No. You can have as many functions as you like; they just take turns.",
        },
        {
          id: "c",
          text: "Each line waits one second before the next",
          explanation: "No. Lines run as fast as they can, one after the other.",
        },
        {
          id: "d",
          text: "Timers and clicks run at the same moment as your script, side by side",
          explanation: "No. They wait in a queue and run only when the call stack is empty.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "zero-delay-timer",
      prompt: "When does the function passed to `setTimeout(fn, 0)` run?",
      options: [
        {
          id: "a",
          text: "Immediately, on the same line",
          explanation: "No. setTimeout only schedules fn and returns at once.",
        },
        {
          id: "b",
          text: "After the current script has finished and the microtasks have run",
          explanation:
            "Right. It waits in the task queue, and the event loop takes it once the stack and the microtask queue are empty.",
        },
        {
          id: "c",
          text: "Before any promise callbacks",
          explanation: "No. Promise callbacks are microtasks, and microtasks run first.",
        },
        {
          id: "d",
          text: "Never, because a delay of 0 means no delay is set",
          explanation: "No. A delay of 0 means as soon as possible, which is still later.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "then-queue",
      prompt: "Where does the callback given to `Promise.resolve(5).then(callback)` wait?",
      options: [
        {
          id: "a",
          text: "In the microtask queue",
          explanation: "Right. Promise callbacks are microtasks.",
        },
        {
          id: "b",
          text: "In the task queue, behind any timers",
          explanation: "No. That is where timer functions wait.",
        },
        {
          id: "c",
          text: "Nowhere: it runs straight away because the promise already has its value",
          explanation:
            "No. A then callback always runs later, after the current script, even when the value is ready.",
        },
        {
          id: "d",
          text: "On the call stack, under the script",
          explanation: "No. The call stack holds running functions, not waiting ones.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "mixed-order",
      prompt:
        'In what order does this print? `setTimeout(() => console.log("T"), 0); queueMicrotask(() => console.log("M")); console.log("S");`',
      options: [
        {
          id: "a",
          text: "T, M, S",
          explanation: "No. Neither callback can run before the script's own line.",
        },
        {
          id: "b",
          text: "S, T, M",
          explanation:
            "No. The timer was set first, but microtasks always run before the next task.",
        },
        {
          id: "c",
          text: "S, M, T",
          explanation: "Right. Script first, then every microtask, then one task.",
        },
        {
          id: "d",
          text: "M, S, T",
          explanation: "No. queueMicrotask waits for the script to end like everything else.",
        },
      ],
      correct: ["c"],
    },
    {
      id: "stack-when-timer-runs",
      prompt: "A timer's function starts running. What is below it on the call stack?",
      options: [
        {
          id: "a",
          text: "Nothing: the script has already finished, so the callback has the stack to itself",
          explanation:
            "Right. The event loop only starts a task when the stack is empty, so the callback starts at the bottom.",
        },
        {
          id: "b",
          text: "The setTimeout call that scheduled it",
          explanation: "No. setTimeout returned long ago, straight after scheduling the function.",
        },
        {
          id: "c",
          text: "The whole script, paused at the line where the timer was set",
          explanation: "No. The script ran to its end before any timer could start.",
        },
        {
          id: "d",
          text: "Every other timer that is waiting",
          explanation: "No. Waiting timers sit in the task queue, not on the stack.",
        },
      ],
      correct: ["a"],
    },
  ],
});
