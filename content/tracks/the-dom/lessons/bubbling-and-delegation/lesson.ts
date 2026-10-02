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

const WHO_HEARS_PAGE = page("Menu", [
  '<ul id="menu">',
  '  <li id="tea"><span id="label">Tea</span></li>',
  "</ul>",
]);

const WHO_HEARS = js(
  'document.addEventListener("click", () => console.log("document"));',
  'document.querySelector("#menu").addEventListener("click", () => console.log("menu"));',
  'document.querySelector("#tea").addEventListener("click", () => console.log("tea"));',
  "",
  'document.querySelector("#label").click();',
  'document.querySelector("#menu").click();',
);

const MENU_PAGE = page(
  "Account menu",
  [
    '<button id="open">Menu</button>',
    '<ul id="menu" class="hidden">',
    "  <li>Profile</li>",
    "  <li>Settings</li>",
    "</ul>",
    '<p id="elsewhere">Click anywhere else to close the menu.</p>',
  ],
  [".hidden { display: none; }"],
);

const menu = (openBody: string[]) =>
  js(
    'const open = document.querySelector("#open");',
    'const menu = document.querySelector("#menu");',
    "",
    'open.addEventListener("click", (event) => {',
    ...openBody,
    '  menu.classList.remove("hidden");',
    "});",
    "",
    'document.addEventListener("click", () => {',
    '  menu.classList.add("hidden");',
    "});",
  );

const CHORES_PAGE = page("Chores", [
  '<ul id="tasks">',
  '  <li>Water the plants <button class="remove">Remove</button></li>',
  '  <li>Sort the post <button class="remove">Remove</button></li>',
  "</ul>",
]);

const chores = (listener: string[]) =>
  js(
    'const tasks = document.querySelector("#tasks");',
    "",
    "// Adds a task at the end of the list. Leave this function as it is.",
    "function addTask(text) {",
    '  const li = document.createElement("li");',
    "  li.textContent = `${text} `;",
    '  const button = document.createElement("button");',
    '  button.className = "remove";',
    '  button.textContent = "Remove";',
    "  li.append(button);",
    "  tasks.append(li);",
    "}",
    "",
    "// Add ONE click listener to the list here.",
    ...listener,
    "",
    'addTask("Feed the cat");',
  );

const PALETTE_PAGE = page(
  "Palette",
  [
    '<div id="palette">',
    '  <button class="swatch"><span class="dot teal"></span> Teal</button>',
    '  <button class="swatch"><span class="dot coral"></span> Coral</button>',
    '  <button class="swatch"><span class="dot gold"></span> Gold</button>',
    "</div>",
    '<p id="chosen">Pick a colour.</p>',
  ],
  [
    "#palette { padding: 12px; border: 1px dashed #9aa5b1; }",
    ".dot { display: inline-block; width: 12px; height: 12px; border-radius: 50%; }",
    ".teal { background: teal; } .coral { background: coral; } .gold { background: gold; }",
  ],
);

const palette = (start: string, method: string) =>
  js(
    'const palette = document.querySelector("#palette");',
    'const chosen = document.querySelector("#chosen");',
    "",
    'palette.addEventListener("click", (event) => {',
    `  const swatch = ${start}.${method}(".swatch");`,
    "  if (!swatch) {",
    "    return;",
    "  }",
    "  chosen.textContent = `You picked ${swatch.textContent.trim()}.`;",
    "});",
  );

const TOOLS_PAGE = page(
  "Toolbar",
  [
    '<div id="tools">',
    "  <button>Bold</button>",
    "  <button>Italic</button>",
    "  <button>Underline</button>",
    "</div>",
    '<p id="status">Nothing selected</p>',
  ],
  ["#tools { padding: 12px; background: #eef2f6; }"],
);

const TOOLS_HEAD = [
  'const tools = document.querySelector("#tools");',
  'const statusLine = document.querySelector("#status");',
  "",
  "// One click listener on the toolbar goes here.",
];

export default defineLesson({
  slug: "bubbling-and-delegation",
  track: "the-dom",
  title: "Bubbling and delegation",
  summary:
    "Follow an event as it bubbles up the tree, tell event.target from event.currentTarget, stop an event with stopPropagation, and handle many children with one delegated listener using closest and matches.",
  minutes: 30,
  access: "pro",
  concepts: ["dom", "events", "event-bubbling", "event-delegation", "closest", "matches"],
  glossary: ["event-bubbling", "capture-phase", "event-delegation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-events-travel.mdx"),
      example: {
        files: {
          "index.html": page(
            "Nested boxes",
            [
              '<section id="card" class="box">',
              "  Card",
              '  <div id="row" class="box">',
              "    Row",
              '    <button id="buy">Buy</button>',
              "  </div>",
              "</section>",
            ],
            [".box { border: 2px solid #9aa5b1; padding: 12px; margin: 8px; }"],
          ),
          "main.js": js(
            'const card = document.querySelector("#card");',
            'const row = document.querySelector("#row");',
            'const buy = document.querySelector("#buy");',
            "",
            'card.addEventListener("click", () => console.log("card heard it"));',
            'row.addEventListener("click", () => console.log("row heard it"));',
            'buy.addEventListener("click", () => console.log("button heard it"));',
            "",
            "buy.click();",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "who-hears-it",
        type: "predict",
        prompt:
          "Three listeners wait for clicks: on `document`, on the list `#menu` and on its item `#tea`. The program then clicks the text inside the item, and after that the list itself. Type the five lines it prints, in order.",
        mode: "dom",
        starter: { "index.html": WHO_HEARS_PAGE, "main.js": WHO_HEARS },
        solution: { "index.html": WHO_HEARS_PAGE, "main.js": WHO_HEARS },
        answer: "tea\nmenu\ndocument\nmenu\ndocument",
        wrongAnswer: "document\nmenu\ntea\nmenu\ndocument",
        hints: [
          "The event starts where the click happened. Which way does it travel from there?",
          "A bubbling event visits the clicked element first, then each parent up to `document`. The order you added the listeners does not matter, and a click on the list never reaches the item inside it. See the section on how events travel and [event bubbling](/reference/event-bubbling).",
          "t__\nm___\nd_______\nm___\nd_______",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-target-and-stopping.mdx"),
      example: {
        files: {
          "index.html": page("Fruit", [
            '<ul id="fruit">',
            '  <li id="fig">Fig</li>',
            '  <li id="kiwi">Kiwi</li>',
            "</ul>",
          ]),
          "main.js": js(
            'const list = document.querySelector("#fruit");',
            "",
            'list.addEventListener("click", (event) => {',
            "  console.log(`bubbling: target ${event.target.id}, currentTarget ${event.currentTarget.id}`);",
            "});",
            "list.addEventListener(",
            '  "click",',
            "  (event) => console.log(`capturing: target ${event.target.id}`),",
            "  { capture: true },",
            ");",
            "",
            'document.querySelector("#fig").addEventListener("click", () => {',
            '  console.log("fig\'s own listener");',
            "});",
            'document.querySelector("#kiwi").addEventListener("click", (event) => {',
            "  event.stopPropagation();",
            '  console.log("kiwi stops the event here");',
            "});",
            "",
            'document.querySelector("#fig").click();',
            'document.querySelector("#kiwi").click();',
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "menu-stays-open",
        type: "fix",
        prompt:
          "Clicking Menu should open the menu, and clicking anywhere else should close it. But the menu never seems to open. Find out what happens to the click and fix it, keeping the close-on-click-elsewhere behaviour.",
        mode: "dom",
        starter: { "index.html": MENU_PAGE, "main.js": menu([]) },
        solution: { "index.html": MENU_PAGE, "main.js": menu(["  event.stopPropagation();"]) },
        checks: [
          {
            type: "dom",
            selector: "#menu.hidden",
            exists: false,
            events: [{ type: "click", selector: "#open" }],
            message: "After a click on Menu, the menu should be open (without the hidden class).",
          },
          {
            type: "dom",
            selector: "#menu.hidden",
            events: [
              { type: "click", selector: "#open" },
              { type: "click", selector: "#elsewhere" },
            ],
            message: "A click somewhere else on the page should still close the menu.",
          },
        ],
        hints: [
          "The click on Menu does not stop at the button. Where else does it arrive?",
          "The click bubbles from the button up to `document`, whose listener hides the menu straight after it was shown. Stop the event in the button's listener. See the section on target and stopping and [event bubbling](/reference/event-bubbling).",
          'open.addEventListener("click", (event) => {\n  event.________________();\n  menu.classList.remove("hidden");\n});',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-delegation.mdx"),
      example: {
        files: {
          "index.html": page("Shopping", [
            '<form id="add-form">',
            '  <input id="new-item" placeholder="Something to buy" />',
            "  <button>Add</button>",
            "</form>",
            '<ul id="shopping">',
            '  <li>Rice <button class="remove">Remove</button></li>',
            '  <li>Lemons <button class="remove">Remove</button></li>',
            "</ul>",
          ]),
          "main.js": js(
            'const list = document.querySelector("#shopping");',
            'const form = document.querySelector("#add-form");',
            'const input = document.querySelector("#new-item");',
            "",
            'list.addEventListener("click", (event) => {',
            '  const button = event.target.closest(".remove");',
            "  if (!button) {",
            "    return;",
            "  }",
            '  console.log("removing", button.closest("li").firstChild.textContent.trim());',
            '  button.closest("li").remove();',
            "});",
            "",
            'form.addEventListener("submit", (event) => {',
            "  event.preventDefault();",
            '  const li = document.createElement("li");',
            "  li.textContent = `${input.value} `;",
            '  const button = document.createElement("button");',
            '  button.className = "remove";',
            '  button.textContent = "Remove";',
            "  li.append(button);",
            "  list.append(li);",
            '  input.value = "";',
            "});",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "remove-chores",
        type: "code",
        prompt:
          "Each chore has a Remove button. Add **one** click listener to the list `#tasks` that removes a chore when its Remove button is clicked. It must also work for the chore that `addTask` adds at the end, and a click on a chore's text should leave the list alone.",
        mode: "dom",
        starter: { "index.html": CHORES_PAGE, "main.js": chores([""]) },
        solution: {
          "index.html": CHORES_PAGE,
          "main.js": chores([
            'tasks.addEventListener("click", (event) => {',
            '  const button = event.target.closest(".remove");',
            "  if (!button) {",
            "    return;",
            "  }",
            '  button.closest("li").remove();',
            "});",
          ]),
        },
        wrongExample: {
          "index.html": CHORES_PAGE,
          "main.js": chores([
            'for (const button of document.querySelectorAll(".remove")) {',
            '  button.addEventListener("click", () => button.closest("li").remove());',
            "}",
          ]),
        },
        checks: [
          {
            type: "dom",
            selector: "#tasks li",
            count: 2,
            events: [{ type: "click", selector: "#tasks li:nth-child(1) .remove" }],
            message: "Clicking the first chore's Remove button should take that chore away.",
          },
          {
            type: "dom",
            selector: "#tasks li",
            count: 2,
            events: [{ type: "click", selector: "#tasks li:nth-child(3) .remove" }],
            message:
              "The Remove button of the chore added by addTask, after your code ran, should work too.",
          },
          {
            type: "dom",
            selector: "#tasks li:first-child",
            text: "Sort the post",
            textMatch: "contains",
            events: [{ type: "click", selector: "#tasks li:nth-child(1) .remove" }],
            message: "Only the chore whose button was clicked should go.",
          },
          {
            type: "dom",
            selector: "#tasks li",
            count: 3,
            events: [{ type: "click", selector: "#tasks li:nth-child(2)" }],
            message: "A click on a chore's text, not its button, should remove nothing.",
          },
        ],
        hints: [
          "Put the listener on `#tasks`, then ask which element inside it was clicked.",
          '`event.target.closest(".remove")` finds the Remove button that was clicked, or `null` when the click was somewhere else. From the button, `closest("li")` finds its chore. See the section on delegation and [event delegation](/reference/event-delegation).',
          'tasks.addEventListener("click", (event) => {\n  const button = event.target._______(".remove");\n  if (!button) {\n    ______;\n  }\n  button.closest("__").remove();\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "swatch-picker",
        type: "blanks",
        prompt:
          "Each swatch is a button with a coloured dot inside. Fill in the blanks so that a click anywhere on a swatch, dot included, shows its name in `#chosen`, and a click on the empty space around the swatches changes nothing.",
        mode: "dom",
        starter: { "index.html": PALETTE_PAGE, "main.js": palette("{{start}}", "{{method}}") },
        solution: { "index.html": PALETTE_PAGE, "main.js": palette("event.target", "closest") },
        blanks: [
          { id: "start", answer: "event.target" },
          { id: "method", answer: "closest" },
        ],
        wrongExample: {
          "index.html": PALETTE_PAGE,
          "main.js": palette("event.currentTarget", "closest"),
        },
        checks: [
          {
            type: "dom",
            selector: "#chosen",
            text: "You picked Coral.",
            events: [{ type: "click", selector: ".swatch:nth-child(2)" }],
            message: "Clicking a swatch should show its name.",
          },
          {
            type: "dom",
            selector: "#chosen",
            text: "You picked Gold.",
            events: [{ type: "click", selector: ".swatch:nth-child(3) .dot" }],
            message: "Clicking the dot inside a swatch should show that swatch's name as well.",
          },
          {
            type: "dom",
            selector: "#chosen",
            text: "Pick a colour.",
            events: [{ type: "click", selector: "#palette" }],
            message: "A click on the space between swatches should leave the message alone.",
          },
        ],
        hints: [
          "Start from the element that was really clicked, and walk up until you reach a swatch.",
          "`event.target` is where the click happened, perhaps the dot; `event.currentTarget` is the palette itself. `closest` walks up from an element to the first one that matches. See the section on delegation and [event delegation](/reference/event-delegation).",
          'const swatch = event.______.c______(".swatch");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "toolbar-status",
        type: "code",
        prompt:
          "Add one click listener to the toolbar `#tools`. When the clicked element is a button, show its text followed by ` selected` in `#status`, for example `Italic selected`. Use `matches` to test the clicked element, so clicks on the toolbar's empty space change nothing.",
        mode: "dom",
        starter: { "index.html": TOOLS_PAGE, "main.js": js(...TOOLS_HEAD, "") },
        solution: {
          "index.html": TOOLS_PAGE,
          "main.js": js(
            ...TOOLS_HEAD,
            'tools.addEventListener("click", (event) => {',
            '  if (event.target.matches("button")) {',
            "    statusLine.textContent = `${event.target.textContent} selected`;",
            "  }",
            "});",
          ),
        },
        wrongExample: {
          "index.html": TOOLS_PAGE,
          "main.js": js(
            ...TOOLS_HEAD,
            'tools.addEventListener("click", (event) => {',
            "  statusLine.textContent = `${event.target.textContent} selected`;",
            "});",
          ),
        },
        checks: [
          {
            type: "dom",
            selector: "#status",
            text: "Italic selected",
            events: [{ type: "click", selector: "#tools button:nth-child(2)" }],
            message: "Clicking a toolbar button should show its text and the word selected.",
          },
          {
            type: "dom",
            selector: "#status",
            text: "Underline selected",
            events: [
              { type: "click", selector: "#tools button:nth-child(1)" },
              { type: "click", selector: "#tools button:nth-child(3)" },
            ],
            message: "After two clicks, #status should name the button clicked last.",
          },
          {
            type: "dom",
            selector: "#status",
            text: "Nothing selected",
            events: [{ type: "click", selector: "#tools" }],
            message: "A click on the toolbar's empty space should leave #status as it was.",
          },
        ],
        hints: [
          "Inside the listener, first decide whether `event.target` is a button at all.",
          '`event.target.matches("button")` is `true` only when the clicked element is a button. Without that test, a click on the toolbar itself makes `event.target` the toolbar. See the section on delegation and [event delegation](/reference/event-delegation).',
          'tools.addEventListener("click", (event) => {\n  if (event.target._______("______")) {\n    statusLine.textContent = `${event.target.___________} selected`;\n  }\n});',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "first-to-hear",
      prompt:
        "A `<span>` sits inside an `<li>` inside a `<ul>`, and all three have click listeners. You click the span. Whose listener runs first?",
      options: [
        {
          id: "a",
          text: "The span's",
          explanation: "Right. The event starts at its target and bubbles up from there.",
        },
        {
          id: "b",
          text: "The ul's",
          explanation:
            "No. The list's listener runs last of the three, as the event bubbles up to it.",
        },
        {
          id: "c",
          text: "Whichever listener was added first",
          explanation: "No. The order comes from the tree, not from the order of your code.",
        },
        {
          id: "d",
          text: "Only the span's; the others never run",
          explanation: "No. Unless a listener stops it, the click bubbles on to every parent.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "target-or-current",
      prompt:
        "A listener on a `<ul>` runs because someone clicked one of its `<li>` items. What are `event.target` and `event.currentTarget`?",
      options: [
        {
          id: "a",
          text: "`target` is the li, `currentTarget` is the ul",
          explanation:
            "Right. target is where the click started; currentTarget is the element whose listener is running.",
        },
        {
          id: "b",
          text: "`target` is the ul, `currentTarget` is the li",
          explanation: "No. It is the other way round.",
        },
        {
          id: "c",
          text: "Both are the li",
          explanation: "No. currentTarget is the element the running listener was added to.",
        },
        {
          id: "d",
          text: "Both are the ul",
          explanation: "No. target stays the clicked element at every stop.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "delegation-later",
      prompt: "Why does a delegated listener also work for items added to the list later?",
      options: [
        {
          id: "a",
          text: "The listener is on the parent, and clicks on new children bubble up to it",
          explanation: "Right. The parent was there all along, so it hears every child's events.",
        },
        {
          id: "b",
          text: "The browser copies the listener onto each new item",
          explanation: "No. Nothing is copied; new items have no listeners of their own.",
        },
        {
          id: "c",
          text: "addEventListener re-runs whenever the page changes",
          explanation: "No. It runs once and adds one listener.",
        },
        {
          id: "d",
          text: "It does not: delegation only covers items that existed at the start",
          explanation:
            "No. That is the weakness of a loop adding one listener per item, not of delegation.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "closest-nothing",
      prompt:
        'What does `element.closest(".remove")` give back when neither the element nor any parent matches?',
      options: [
        {
          id: "a",
          text: "`null`",
          explanation: "Right. That is why delegated listeners check the result before using it.",
        },
        {
          id: "b",
          text: "The element itself",
          explanation: "No. It only gives back an element that matches the selector.",
        },
        {
          id: "c",
          text: "`false`",
          explanation: "No. `matches` gives true or false; `closest` gives an element or null.",
        },
        {
          id: "d",
          text: "It throws an error",
          explanation: "No. Finding nothing is normal and is not an error.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stop-propagation",
      prompt: "A button's click listener calls `event.stopPropagation()`. What changes?",
      options: [
        {
          id: "a",
          text: "Bubbling listeners on the button's parents do not run for that click",
          explanation: "Right. The event's journey ends at the button.",
        },
        {
          id: "b",
          text: "The button's own listener stops running halfway",
          explanation: "No. The rest of that listener still runs.",
        },
        {
          id: "c",
          text: "The button ignores all future clicks",
          explanation: "No. It only affects this one event.",
        },
        {
          id: "d",
          text: "The browser's default action is cancelled",
          explanation: "No. That is what `preventDefault()` does.",
        },
      ],
      correct: ["a"],
    },
  ],
});
