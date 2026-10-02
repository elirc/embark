import { defineLesson, mdx } from "@/lib/content/define";

/** A small page with an optional <style> block; main.js is loaded last. */
const page = (title: string, css: string[], ...body: string[]) =>
  [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>${title}</title>`,
    ...(css.length > 0
      ? ["    <style>", ...css.map((rule) => `      ${rule}`), "    </style>"]
      : []),
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
    "",
  ].join("\n");

const clicker = page(
  "Clicker",
  [],
  "<h1>Clicker</h1>",
  '<p>Clicks: <span id="count">0</span></p>',
  '<button id="add">Click me</button>',
);

const visitors = page(
  "Visitors",
  [],
  "<h1>Visitors</h1>",
  '<p>Count: <span id="count">0</span></p>',
  '<button id="add">Add one</button>',
);
const visitorsStart =
  'const button = document.querySelector("#add");\nconst output = document.querySelector("#count");\n// Keep a count, and add one to it on every click.\n';
const visitorsScript = (inside: boolean) =>
  inside
    ? `${visitorsStart}button.addEventListener("click", () => {\n  let count = 0;\n  count = count + 1;\n  output.textContent = count;\n});\n`
    : `${visitorsStart}let count = 0;\nbutton.addEventListener("click", () => {\n  count = count + 1;\n  output.textContent = count;\n});\n`;

const echo = page(
  "Echo",
  [],
  '<input id="box" placeholder="Type here" />',
  '<p id="echo">Nothing typed yet.</p>',
);

const note = page(
  "Note",
  [],
  '<label for="message">Message</label>',
  '<textarea id="message" maxlength="50"></textarea>',
  '<p id="chars">0 / 50</p>',
);
const noteStart =
  'const message = document.querySelector("#message");\nconst chars = document.querySelector("#chars");\n// Update the count every time the text changes.\n';
const noteScript = (type: string) =>
  `${noteStart}message.addEventListener("${type}", () => {\n  chars.textContent = \`\${message.value.length} / 50\`;\n});\n`;

const goPage = page("Go", [], '<button id="go">Go</button>');
const goScript =
  'const button = document.querySelector("#go");\nconsole.log("one");\nbutton.addEventListener("click", () => {\n  console.log("clicked");\n});\nconsole.log("two");\nbutton.click();\nconsole.log("three");\n';

const helpPage = page(
  "Help",
  ["#help { display: none; }", "#help.open { display: block; }"],
  '<button id="help-button">Show help</button>',
  '<div id="help">Press Enter to add an item.</div>',
  '<button id="claim">Claim the prize</button>',
  '<p id="prize">One prize left.</p>',
);

const quiz = page(
  "Capital cities",
  [],
  "<h1>Capital cities</h1>",
  "<p>What is the capital of Kenya?</p>",
  '<button id="reveal">Show answer</button>',
  '<p id="answer"></p>',
);
const quizScript = (listener: string) =>
  `const button = document.querySelector("#reveal");\nconst answer = document.querySelector("#answer");\n\nfunction showAnswer() {\n  answer.textContent = "Nairobi";\n}\n\nbutton.addEventListener("click", ${listener});\n`;

const packing = page(
  "Packing list",
  [],
  "<h1>Packing list</h1>",
  '<input id="new-item" placeholder="Type an item, then press Enter" />',
  '<ul id="items"></ul>',
);
const packingStart =
  'const box = document.querySelector("#new-item");\nconst list = document.querySelector("#items");\n// When Enter is pressed in the box, add what was typed to the list.\n';
const packingBody =
  '  const item = document.createElement("li");\n  item.textContent = box.value;\n  list.append(item);\n';

const typeTent = { type: "input" as const, selector: "#new-item", value: "Tent" };
const pressEnter = { type: "keydown" as const, selector: "#new-item", key: "Enter" };

export default defineLesson({
  slug: "events",
  track: "the-dom",
  title: "Events and listeners",
  summary:
    "Run code when the visitor clicks, types or presses a key: add listeners with addEventListener, keep state between events, read the event object, build a counter, a toggle and a live character count, and remove a listener.",
  minutes: 30,
  access: "pro",
  concepts: ["dom", "events", "event-listeners", "event-object", "callbacks", "state"],
  glossary: ["event", "event-listener", "event-object"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-listening.mdx"),
      example: {
        files: {
          "index.html": clicker,
          "main.js":
            'const button = document.querySelector("#add");\nlet count = 0;\n\nbutton.addEventListener("click", () => {\n  count = count + 1;\n  document.querySelector("#count").textContent = count;\n});\n\nconsole.log("The script has finished. Now click the button.");\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "visitor-counter",
        type: "code",
        prompt:
          "Make the button count visitors. Keep the count in a variable, and on every click of `#add` add one to it and show the new count in `#count`.",
        mode: "dom",
        starter: { "index.html": visitors, "main.js": visitorsStart },
        solution: { "index.html": visitors, "main.js": visitorsScript(false) },
        wrongExample: { "index.html": visitors, "main.js": visitorsScript(true) },
        checks: [
          {
            type: "dom",
            selector: "#count",
            text: "1",
            events: [{ type: "click", selector: "#add" }],
            message: "After one click, the count should show 1.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "3",
            events: [
              { type: "click", selector: "#add" },
              { type: "click", selector: "#add" },
              { type: "click", selector: "#add" },
            ],
            message: "After three clicks, the count should show 3.",
          },
        ],
        hints: [
          "Where should the count variable live so it remembers its value between clicks?",
          "Declare the count with `let` outside the listener. Inside, add one and set `output.textContent`. A variable declared inside the listener starts again on every click. See the section on listening and [event listener](/reference/event-listener).",
          'let count = _;\nbutton.addEventListener("_____", () => {\n  count = count + 1;\n  output.textContent = _____;\n});',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-the-event-object.mdx"),
      example: {
        files: {
          "index.html": echo,
          "main.js":
            'const box = document.querySelector("#box");\nconst echo = document.querySelector("#echo");\n\nbox.addEventListener("input", (event) => {\n  echo.textContent = `You typed: ${event.target.value}`;\n});\n\nbox.addEventListener("keydown", (event) => {\n  if (event.key === "Enter") {\n    console.log(`Enter pressed. The box holds: ${box.value}`);\n  }\n});\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "character-count",
        type: "code",
        prompt:
          "Show a live character count. Every time the text in `#message` changes, write the number of characters, then ` / 50`, into `#chars`. After typing `Hello` it should read `5 / 50`.",
        mode: "dom",
        starter: { "index.html": note, "main.js": noteStart },
        solution: { "index.html": note, "main.js": noteScript("input") },
        wrongExample: { "index.html": note, "main.js": noteScript("change") },
        checks: [
          {
            type: "dom",
            selector: "#chars",
            text: "5 / 50",
            events: [{ type: "input", selector: "#message", value: "Hello" }],
            message:
              "While the visitor types, the count should follow the text: 5 characters give `5 / 50`.",
          },
          {
            type: "dom",
            selector: "#chars",
            text: "20 / 50",
            events: [{ type: "input", selector: "#message", value: "Ferry leaves at noon" }],
            message: "The count should match any text, not just one word.",
          },
        ],
        hints: [
          "Which event type fires on every keystroke in a text box?",
          'Listen for `"input"`, then read the box\'s `value.length`. `"change"` only fires when the box loses focus. See the section on the event object and [event object](/reference/event-object).',
          'message.addEventListener("_____", () => {\n  chars.textContent = `${message.value.______} / 50`;\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "when-listeners-run",
        type: "predict",
        prompt:
          "Pick what this script prints. `button.click()` clicks the button from code, just as a visitor would. Then run it to check.",
        mode: "dom",
        starter: { "index.html": goPage, "main.js": goScript },
        solution: { "index.html": goPage, "main.js": goScript },
        answer: "one\ntwo\nclicked\nthree",
        answerMode: "choose",
        options: [
          "one\nclicked\ntwo\nthree",
          "one\ntwo\nthree",
          "one\ntwo\nclicked\nthree",
          "one\ntwo\nthree\nclicked",
        ],
        wrongAnswer: "one\nclicked\ntwo\nthree",
        hints: [
          "Does adding a listener run it? When is the button clicked?",
          "`addEventListener` only stores the function. It runs when the click happens, which here is the `button.click()` line, in the middle of the script. See the section on listening and [event](/reference/event).",
          "one\ntwo\n_______\nthree",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-toggles-and-removing.mdx"),
      example: {
        files: {
          "index.html": helpPage,
          "main.js":
            'const panel = document.querySelector("#help");\nconst button = document.querySelector("#help-button");\n\nbutton.addEventListener("click", () => {\n  panel.classList.toggle("open");\n  const isOpen = panel.classList.contains("open");\n  button.textContent = isOpen ? "Hide help" : "Show help";\n});\n\nconst claimButton = document.querySelector("#claim");\nconst prize = document.querySelector("#prize");\nlet claims = 0;\n\nfunction claim() {\n  claims = claims + 1;\n  prize.textContent = `Claimed! (clicks that counted: ${claims})`;\n  claimButton.removeEventListener("click", claim);\n}\nclaimButton.addEventListener("click", claim);\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "reveal-answer",
        type: "fix",
        prompt:
          "The answer should stay hidden until the button is clicked. Instead it shows as soon as the page loads. Find the bug and fix it, changing as little as you can.",
        mode: "dom",
        starter: { "index.html": quiz, "main.js": quizScript("showAnswer()") },
        solution: { "index.html": quiz, "main.js": quizScript("showAnswer") },
        checks: [
          {
            type: "dom",
            selector: "#answer",
            text: "",
            message: "Before any click, the answer paragraph should be empty.",
          },
          {
            type: "dom",
            selector: "#answer",
            text: "Nairobi",
            events: [{ type: "click", selector: "#reveal" }],
            message: "After a click on the button, the answer should show.",
          },
        ],
        hints: [
          "Look at the last line. Is `showAnswer` being passed, or called?",
          "Brackets after a function name call it at once. `addEventListener` needs the function itself, so the browser can call it later. See the section on listening and [callback](/reference/callback).",
          'button.addEventListener("click", __________);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "enter-to-add",
        type: "code",
        prompt:
          "Listen for `keydown` on the box. When the key is `Enter`, create an `li` holding the box's `value` and append it to `#items`. Any other key should add nothing.",
        mode: "dom",
        starter: { "index.html": packing, "main.js": packingStart },
        solution: {
          "index.html": packing,
          "main.js": `${packingStart}box.addEventListener("keydown", (event) => {\n  if (event.key === "Enter") {\n${packingBody.replace(/^ {2}/gm, "    ")}  }\n});\n`,
        },
        wrongExample: {
          "index.html": packing,
          "main.js": `${packingStart}box.addEventListener("keydown", () => {\n${packingBody}});\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "#items li",
            count: 1,
            events: [typeTent, pressEnter],
            message: "Typing an item and pressing Enter should add one item to the list.",
          },
          {
            type: "dom",
            selector: "#items li",
            text: "Tent",
            events: [typeTent, pressEnter],
            message: "The new item should hold the text that was in the box.",
          },
          {
            type: "dom",
            selector: "#items li",
            count: 0,
            events: [typeTent, { type: "keydown", selector: "#new-item", key: "a" }],
            message: "Keys other than Enter should not add anything.",
          },
          {
            type: "dom",
            selector: "#items li:last-child",
            text: "Torch",
            events: [
              typeTent,
              pressEnter,
              { type: "input", selector: "#new-item", value: "Torch" },
              pressEnter,
            ],
            message:
              "Each press of Enter should add the box's current text as a new item at the end.",
          },
        ],
        hints: [
          "Give the listener an `event` parameter, and check which key was pressed before adding anything.",
          '`event.key` names the key, so `event.key === "Enter"` is true only for Enter. Inside the `if`, create the `li` and append it as in [creating and removing elements](/lessons/the-dom/creating-and-removing). See the section on the event object and [event object](/reference/event-object).',
          'box.addEventListener("keydown", (_____) => {\n  if (event.___ === "Enter") {\n    const item = document.createElement("li");\n    item.textContent = box._____;\n    list.append(item);\n  }\n});',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "when-a-listener-runs",
      prompt: 'When does the function passed to `addEventListener("click", ...)` run?',
      options: [
        {
          id: "a",
          text: "Each time the element is clicked",
          explanation: "Right. The browser keeps the function and calls it on every click.",
        },
        {
          id: "b",
          text: "Once, when `addEventListener` is called",
          explanation: "No. Adding a listener only stores the function; it does not run it.",
        },
        {
          id: "c",
          text: "Once, after the whole script has finished",
          explanation: "No. It runs only when a click happens, as many times as that happens.",
        },
        {
          id: "d",
          text: "Only on the first click",
          explanation: "No. That needs `{ once: true }` or `removeEventListener`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "brackets-mistake",
      prompt: 'What goes wrong with `button.addEventListener("click", update());`?',
      options: [
        {
          id: "a",
          text: "`update` runs straight away, and its return value is passed instead of the function",
          explanation: "Right. Pass `update` without brackets so the browser can call it later.",
        },
        {
          id: "b",
          text: "Nothing: the brackets are optional",
          explanation: "No. With brackets the function is called on the spot.",
        },
        {
          id: "c",
          text: "`update` runs twice on every click",
          explanation: "No. It runs once, while the listener is being added, and never on a click.",
        },
        {
          id: "d",
          text: "The button is removed from the page",
          explanation: "No. The button stays; it just has no working listener.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "live-typing-event",
      prompt: "Which event type fires on every keystroke in a text box?",
      options: [
        {
          id: "a",
          text: '`"input"`',
          explanation: "Right. It fires each time the text in the box changes.",
        },
        {
          id: "b",
          text: '`"change"`',
          explanation:
            "No. On a text box, `change` fires only when the visitor finishes and the box loses focus.",
        },
        {
          id: "c",
          text: '`"click"`',
          explanation: "No. Typing is not clicking.",
        },
        {
          id: "d",
          text: '`"type"`',
          explanation: "No. There is no event called `type`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "event-target",
      prompt: "Inside a listener, what is `event.target`?",
      options: [
        {
          id: "a",
          text: "The element the event happened on",
          explanation: "Right. For a text box, `event.target.value` is its text.",
        },
        {
          id: "b",
          text: 'The name of the event, such as `"click"`',
          explanation: "No. That is `event.type`.",
        },
        {
          id: "c",
          text: "The key that was pressed",
          explanation: "No. That is `event.key`, on keyboard events.",
        },
        {
          id: "d",
          text: "The listener function itself",
          explanation:
            "No. The event object describes what happened, not the function handling it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "remove-arrow",
      prompt:
        "A listener was added as an arrow function. Why does writing the same arrow function in `removeEventListener` not remove it?",
      options: [
        {
          id: "a",
          text: "Each arrow function you write is a new function, so it does not match the one that was added",
          explanation:
            "Right. Use a named function, or `{ once: true }`, when a listener has to stop.",
        },
        {
          id: "b",
          text: "Arrow functions can never be listeners",
          explanation: "No. They make fine listeners; they are just hard to remove.",
        },
        {
          id: "c",
          text: "`removeEventListener` only works on clicks",
          explanation: "No. It works for every event type.",
        },
        {
          id: "d",
          text: "Listeners can only be removed by reloading the page",
          explanation:
            "No. `removeEventListener` removes one, as long as you pass the same function.",
        },
      ],
      correct: ["a"],
    },
  ],
});
