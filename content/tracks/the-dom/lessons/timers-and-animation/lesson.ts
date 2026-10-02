import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** A small page: the body lines, then main.js. */
const page = (title: string, body: string[], css: string[] = []) =>
  js(
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>${title}</title>`,
    "    <style>",
    "      body { font-family: system-ui, sans-serif; margin: 20px; }",
    "      button { font: inherit; padding: 4px 10px; margin: 2px; }",
    ...css.map((line) => `      ${line}`),
    "    </style>",
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
  );

const TIMER_ORDER = js(
  'console.log("A");',
  'setTimeout(() => console.log("B"), 100);',
  'setTimeout(() => console.log("C"), 0);',
  'setTimeout(() => console.log("D"), 50);',
  'console.log("E");',
);

const REMINDER_PAGE = page("Stretch reminder", [
  '<button id="remind">Remind me in 3 seconds</button>',
  '<button id="cancel">Cancel</button>',
  '<p id="note">No reminder set.</p>',
]);

const reminder = (declare: string) =>
  js(
    'const note = document.querySelector("#note");',
    "let timerId;",
    "",
    'document.querySelector("#remind").addEventListener("click", () => {',
    '  note.textContent = "Reminder set.";',
    `  ${declare}timerId = setTimeout(() => {`,
    '    note.textContent = "Time to stretch!";',
    "  }, 3000);",
    "});",
    "",
    'document.querySelector("#cancel").addEventListener("click", () => {',
    "  clearTimeout(timerId);",
    '  note.textContent = "Reminder cancelled.";',
    "});",
  );

const COUNTDOWN_PAGE = page(
  "Countdown",
  ['<p id="count">5</p>', '<button id="start">Start</button>'],
  ["#count { font-size: 3rem; font-weight: 700; margin: 8px 0; }"],
);

const COUNTDOWN_HEAD = [
  'const display = document.querySelector("#count");',
  'const start = document.querySelector("#start");',
  "let count = 5;",
  "",
  "// When Start is clicked, count down once a second.",
];

const countdown = (stop: string[]) =>
  js(
    ...COUNTDOWN_HEAD,
    'start.addEventListener("click", () => {',
    "  const id = setInterval(() => {",
    "    count = count - 1;",
    "    if (count === 0) {",
    '      display.textContent = "Go!";',
    ...stop,
    "    } else {",
    "      display.textContent = count;",
    "    }",
    "  }, 1000);",
    "});",
  );

const STOPWATCH_PAGE = page(
  "Stopwatch",
  [
    '<p><span id="seconds">0</span> seconds</p>',
    '<button id="start">Start</button>',
    '<button id="stop">Stop</button>',
  ],
  ["#seconds { font-size: 2rem; font-weight: 700; }"],
);

const stopwatch = (create: string, ms: string, clear: string) =>
  js(
    'const shown = document.querySelector("#seconds");',
    "let seconds = 0;",
    "let timerId;",
    "",
    'document.querySelector("#start").addEventListener("click", () => {',
    `  timerId = ${create}(() => {`,
    "    seconds = seconds + 1;",
    "    shown.textContent = seconds;",
    `  }, ${ms});`,
    "});",
    "",
    'document.querySelector("#stop").addEventListener("click", () => {',
    `  ${clear}(timerId);`,
    "});",
  );

const SLIDE_PAGE = page(
  "Slide",
  ['<div id="track"><div id="box"></div></div>', '<button id="go">Go</button>'],
  [
    "#track { width: 260px; padding: 8px 0; border-bottom: 2px solid #9aa5b1; }",
    "#box { position: relative; left: 0; width: 40px; height: 40px; background: teal; }",
  ],
);

const SLIDE_HEAD = ['const box = document.querySelector("#box");', "let x = 0;", ""];

const SLIDE_TAIL = [
  "",
  'document.querySelector("#go").addEventListener("click", () => {',
  "  requestAnimationFrame(step);",
  "});",
];

const slide = (body: string[]) =>
  js(
    ...SLIDE_HEAD,
    "// Write step() here: move the box 5 pixels, and ask for",
    "// another frame until x reaches 200.",
    ...body,
    ...SLIDE_TAIL,
  );

export default defineLesson({
  slug: "timers-and-animation",
  track: "the-dom",
  title: "Timers and animation frames",
  summary:
    "Run code later with setTimeout, repeat it with setInterval, cancel both, see how the event loop queues timer callbacks, and move elements smoothly with requestAnimationFrame.",
  minutes: 30,
  access: "pro",
  concepts: ["timers", "set-timeout", "set-interval", "event-loop", "request-animation-frame"],
  glossary: ["timer", "event-loop", "task-queue", "interval", "animation-frame"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-later.mdx"),
      example: {
        files: {
          "main.js": js(
            'console.log("Order placed");',
            "setTimeout(() => {",
            '  console.log("Tea is ready");',
            "}, 600);",
            "setTimeout(() => {",
            '  console.log("Toast is ready");',
            "}, 300);",
            "const cakeId = setTimeout(() => {",
            '  console.log("Cake is ready");',
            "}, 900);",
            "clearTimeout(cakeId);",
            'console.log("Waiting...");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "timer-order",
        type: "predict",
        prompt:
          "Read the program and type the five letters in the order they are printed, one per line. Then run it to check.",
        mode: "console",
        fakeClock: true,
        starter: { "main.js": TIMER_ORDER },
        solution: { "main.js": TIMER_ORDER },
        answer: "A\nE\nC\nD\nB",
        wrongAnswer: "A\nC\nE\nD\nB",
        hints: [
          "Which lines run while the script is still going, and which ones wait?",
          "Timer functions wait in the task queue until the whole script has finished, even with a delay of 0. Then they run shortest delay first. See the section on running code later and [event loop](/reference/event-loop).",
          "A\n_\nC\n_\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cancel-reminder",
        type: "fix",
        prompt:
          "Clicking the first button sets a reminder for 3 seconds later. The Cancel button should stop it, but the reminder still appears after you cancel. Find the bug and fix it.",
        mode: "dom",
        fakeClock: true,
        starter: { "index.html": REMINDER_PAGE, "main.js": reminder("const ") },
        solution: { "index.html": REMINDER_PAGE, "main.js": reminder("") },
        checks: [
          {
            type: "dom",
            selector: "#note",
            text: "Time to stretch!",
            events: [
              { type: "click", selector: "#remind" },
              { type: "wait", ms: 3000 },
            ],
            message: "Three seconds after the first button is clicked, the reminder should show.",
          },
          {
            type: "dom",
            selector: "#note",
            text: "Reminder cancelled.",
            events: [
              { type: "click", selector: "#remind" },
              { type: "click", selector: "#cancel" },
              { type: "wait", ms: 4000 },
            ],
            message: "After Cancel, the reminder should never appear.",
          },
        ],
        hints: [
          "Which `timerId` does `clearTimeout` receive? Is it the one that holds the timer's id?",
          "`const timerId` inside the click handler declares a new variable that shadows the outer one, so the outer `timerId` stays `undefined` and `clearTimeout(undefined)` cancels nothing. See the section on running code later and [timer](/reference/timer).",
          "  timerId = setTimeout(() => {\n    // ...\n  }, 3000);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-intervals.mdx"),
      example: {
        files: {
          "index.html": page(
            "Countdown",
            ['<p id="count">5</p>', '<button id="start">Start</button>'],
            ["#count { font-size: 3rem; font-weight: 700; margin: 8px 0; }"],
          ),
          "main.js": js(
            'const display = document.querySelector("#count");',
            'const start = document.querySelector("#start");',
            "",
            'start.addEventListener("click", () => {',
            "  let count = 5;",
            "  display.textContent = count;",
            "  start.disabled = true;",
            "  const id = setInterval(() => {",
            "    count = count - 1;",
            "    display.textContent = count;",
            "    if (count === 0) {",
            "      clearInterval(id);",
            "      start.disabled = false;",
            '      console.log("Done, and the interval is stopped.");',
            "    }",
            "  }, 1000);",
            "});",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "countdown",
        type: "code",
        prompt:
          "When Start is clicked, count down once a second: show 4, then 3, 2 and 1 in `#count`. When the count reaches 0, show `Go!` instead of the number and stop the interval.",
        mode: "dom",
        fakeClock: true,
        starter: { "index.html": COUNTDOWN_PAGE, "main.js": js(...COUNTDOWN_HEAD, "") },
        solution: {
          "index.html": COUNTDOWN_PAGE,
          "main.js": countdown(["      clearInterval(id);"]),
        },
        wrongExample: { "index.html": COUNTDOWN_PAGE, "main.js": countdown([]) },
        checks: [
          {
            type: "dom",
            selector: "#count",
            text: "4",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 1000 },
            ],
            message: "One second after Start, #count should show one less than 5.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "2",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 3000 },
            ],
            message: "Three seconds after Start, #count should have gone down by three.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "Go!",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 5000 },
            ],
            message: "Five seconds after Start, #count should show the finishing word.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "Go!",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 8000 },
            ],
            message: "Once it reaches the end, the countdown should stop and keep showing Go!.",
          },
        ],
        hints: [
          "Start an interval inside the click listener, and decide on each tick what to show.",
          "`setInterval(fn, 1000)` runs `fn` once a second and returns an id. Lower `count` on each tick; when it reaches 0, show the word and call `clearInterval(id)`. See the section on repeating with intervals and [interval](/reference/interval).",
          'start.addEventListener("click", () => {\n  const id = ___________(() => {\n    count = count - 1;\n    if (count === 0) {\n      display.textContent = "Go!";\n      _____________(id);\n    } else {\n      display.textContent = count;\n    }\n  }, ____);\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stopwatch",
        type: "blanks",
        prompt:
          "Fill in the blanks to finish the stopwatch: Start adds one to the seconds every second, and Stop freezes the number.",
        mode: "dom",
        fakeClock: true,
        starter: {
          "index.html": STOPWATCH_PAGE,
          "main.js": stopwatch("{{create}}", "{{ms}}", "{{clear}}"),
        },
        solution: {
          "index.html": STOPWATCH_PAGE,
          "main.js": stopwatch("setInterval", "1000", "clearInterval"),
        },
        blanks: [
          { id: "create", answer: "setInterval" },
          { id: "ms", answer: "1000" },
          { id: "clear", answer: "clearInterval" },
        ],
        wrongExample: {
          "index.html": STOPWATCH_PAGE,
          "main.js": stopwatch("setTimeout", "1000", "clearTimeout"),
        },
        checks: [
          {
            type: "dom",
            selector: "#seconds",
            text: "3",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 3000 },
            ],
            message: "Three seconds after Start, the stopwatch should show 3.",
          },
          {
            type: "dom",
            selector: "#seconds",
            text: "2",
            events: [
              { type: "click", selector: "#start" },
              { type: "wait", ms: 2000 },
              { type: "click", selector: "#stop" },
              { type: "wait", ms: 3000 },
            ],
            message: "After Stop, the number should stay where it was.",
          },
        ],
        hints: [
          "The stopwatch has to tick again and again, so which timer repeats?",
          "`setInterval` repeats every given number of milliseconds, and `clearInterval` stops it. One second is 1000 milliseconds. See the section on repeating with intervals and [interval](/reference/interval).",
          "timerId = setI_______(() => { ... }, ____);\nclearI_______(timerId);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/07-animation-frames.mdx"),
      example: {
        files: {
          "index.html": page(
            "Rolling ball",
            ['<div id="lane"><div id="ball"></div></div>', '<button id="roll">Roll</button>'],
            [
              "#lane { width: 340px; padding: 6px 0; border-bottom: 2px solid #9aa5b1; }",
              "#ball { position: relative; left: 0; width: 36px; height: 36px; border-radius: 50%; background: coral; }",
            ],
          ),
          "main.js": js(
            'const ball = document.querySelector("#ball");',
            'const roll = document.querySelector("#roll");',
            "let x = 0;",
            "let speed = 4;",
            "",
            "function step() {",
            "  x = x + speed;",
            "  if (x >= 300) {",
            "    speed = -4; // turn round at the far end",
            "  }",
            "  ball.style.left = `${x}px`;",
            "  if (x > 0) {",
            "    requestAnimationFrame(step);",
            "  } else {",
            "    speed = 4;",
            "    roll.disabled = false;",
            "  }",
            "}",
            "",
            'roll.addEventListener("click", () => {',
            "  roll.disabled = true;",
            "  requestAnimationFrame(step);",
            "});",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "slide-the-box",
        type: "code",
        prompt:
          "Write the function `step()`. Each time it runs, it should move the box 5 pixels to the right by adding 5 to `x` and setting `box.style.left`, then ask for another animation frame, until `x` reaches 200. The Go button already asks for the first frame.",
        mode: "dom",
        fakeClock: true,
        starter: { "index.html": SLIDE_PAGE, "main.js": slide([""]) },
        solution: {
          "index.html": SLIDE_PAGE,
          "main.js": slide([
            "function step() {",
            "  x = x + 5;",
            "  box.style.left = `${x}px`;",
            "  if (x < 200) {",
            "    requestAnimationFrame(step);",
            "  }",
            "}",
          ]),
        },
        wrongExample: {
          "index.html": SLIDE_PAGE,
          "main.js": slide([
            "function step() {",
            "  x = x + 5;",
            "  box.style.left = `${x}px`;",
            "  requestAnimationFrame(step);",
            "}",
          ]),
        },
        checks: [
          {
            type: "dom",
            selector: "#box",
            style: { property: "left", value: "200px" },
            events: [
              { type: "click", selector: "#go" },
              { type: "wait", ms: 3000 },
            ],
            message:
              "A few seconds after Go, the box should have stopped exactly 200 pixels from where it started.",
          },
          {
            type: "dom",
            selector: '#box[style*="200px"]',
            exists: false,
            events: [
              { type: "click", selector: "#go" },
              { type: "wait", ms: 32 },
            ],
            message:
              "Just after Go, the box should only have moved a little: one small step per frame, not a jump to the end.",
          },
        ],
        hints: [
          "Each call of `step` is one frame: move a little, then decide whether to ask for another frame.",
          "Add 5 to `x`, set `box.style.left` to a text such as `` `${x}px` ``, and call `requestAnimationFrame(step)` again only while `x` is below 200. See the section on animation frames and [animation frame](/reference/animation-frame).",
          "function step() {\n  x = x + _;\n  box.style.left = `${x}__`;\n  if (x < ___) {\n    _____________________(step);\n  }\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "timeout-returns",
      prompt: "What happens on the line `setTimeout(ring, 2000);`?",
      options: [
        {
          id: "a",
          text: "The timer is set and the program moves on to the next line at once",
          explanation:
            "Right. setTimeout returns an id straight away; ring runs about 2 seconds later.",
        },
        {
          id: "b",
          text: "The program pauses for 2 seconds, then calls ring",
          explanation: "No. JavaScript does not stop and wait; the lines below run first.",
        },
        {
          id: "c",
          text: "ring is called now, and again after 2 seconds",
          explanation: "No. ring is passed without brackets, so it is only called later, once.",
        },
        {
          id: "d",
          text: "ring is called every 2 seconds",
          explanation: "No. That is setInterval.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "zero-delay",
      prompt:
        'In what order does this print? `console.log("one"); setTimeout(() => console.log("two"), 0); console.log("three");`',
      options: [
        {
          id: "a",
          text: "one, three, two",
          explanation:
            "Right. The timer's function waits in the task queue until the script has finished.",
        },
        {
          id: "b",
          text: "one, two, three",
          explanation: "No. A delay of 0 still means after the current script, not straight away.",
        },
        {
          id: "c",
          text: "two, one, three",
          explanation: "No. Nothing runs before the script's first line.",
        },
        {
          id: "d",
          text: "one, three, and two never prints",
          explanation: "No. The timer was not cleared, so it does run.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stop-interval",
      prompt: "How do you stop an interval started with `const id = setInterval(tick, 500);`?",
      options: [
        {
          id: "a",
          text: "`clearInterval(id)`",
          explanation: "Right. Pass the id that setInterval gave back.",
        },
        {
          id: "b",
          text: "`clearInterval(tick)`",
          explanation: "No. clearInterval needs the timer's id, not the function.",
        },
        {
          id: "c",
          text: "`id = 0`",
          explanation: "No. Changing the variable does not touch the timer, and id is a const.",
        },
        {
          id: "d",
          text: "`return` inside tick",
          explanation: "No. That ends one tick; the next one still comes.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "why-animation-frame",
      prompt: "Why use `requestAnimationFrame` rather than `setInterval` to move an element?",
      options: [
        {
          id: "a",
          text: "It runs in step with the browser drawing the screen, and pauses in hidden tabs",
          explanation: "Right. Movement looks even and no work is wasted when nobody can see it.",
        },
        {
          id: "b",
          text: "It runs exactly 100 times a second on every screen",
          explanation: "No. It follows the screen's refresh rate, often about 60 times a second.",
        },
        {
          id: "c",
          text: "It keeps calling your function until you cancel it",
          explanation:
            "No. One request means one call; the function asks again for the next frame.",
        },
        {
          id: "d",
          text: "It makes the rest of the script wait until the animation ends",
          explanation: "No. Like timers, it only schedules work for later.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "frame-stops",
      prompt:
        "A `step` function moves a box and then calls `requestAnimationFrame(step)` with no `if` around it. What happens?",
      options: [
        {
          id: "a",
          text: "The box keeps moving forever, off the edge of the page",
          explanation:
            "Right. Each frame asks for another one, so without a stop condition it never ends.",
        },
        {
          id: "b",
          text: "The box moves once and stops",
          explanation: "No. step asks for the next frame every time it runs.",
        },
        {
          id: "c",
          text: "The browser stops it at the edge of the window",
          explanation: "No. The browser does not know where your animation should end.",
        },
        {
          id: "d",
          text: "The page freezes, as with an infinite loop",
          explanation:
            "No. Each frame is a separate short job, so the page stays usable. It just never stops.",
        },
      ],
      correct: ["a"],
    },
  ],
});
