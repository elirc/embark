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
    "      input, button { font: inherit; padding: 4px 10px; margin: 2px; }",
    ...css.map((line) => `      ${line}`),
    "    </style>",
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
  );

const OVERWRITE_PAGE = page("Count", ['<p id="label"></p>']);

const OVERWRITE = js(
  'const label = document.querySelector("#label");',
  "const state = { count: 0 };",
  "",
  "function render() {",
  "  label.textContent = `Count: ${state.count}`;",
  "}",
  "",
  "render();",
  'label.textContent = "Count: 99";',
  "console.log(label.textContent);",
  "state.count = state.count + 1;",
  "render();",
  "console.log(label.textContent);",
);

const TALLY_PAGE = page(
  "Tally",
  [
    '<p id="count">0</p>',
    '<button id="minus">-1</button>',
    '<button id="plus">+1</button>',
    '<button id="reset">Reset</button>',
  ],
  ["#count { font-size: 3rem; font-weight: 700; margin: 8px 0; }", ".negative { color: #b42318; }"],
);

const TALLY_HEAD = [
  'const countText = document.querySelector("#count");',
  "const state = { count: 0 };",
  "",
];

const TALLY_RENDER = [
  "function render() {",
  "  countText.textContent = state.count;",
  '  countText.classList.toggle("negative", state.count < 0);',
  "}",
  "",
];

const tallyButton = (id: string, change: string, rendered = true) => [
  `document.querySelector("#${id}").addEventListener("click", () => {`,
  `  state.count = ${change};`,
  ...(rendered ? ["  render();"] : []),
  "});",
];

const tally = (minusRenders: boolean) =>
  js(
    ...TALLY_HEAD,
    ...TALLY_RENDER,
    ...tallyButton("plus", "state.count + 1"),
    ...tallyButton("minus", "state.count - 1", minusRenders),
    ...tallyButton("reset", "0"),
    "",
    "render();",
  );

const click = (selector: string, times = 1) =>
  Array.from({ length: times }, () => ({ type: "click" as const, selector }));

const DRIFT_PAGE = page("Shopping", [
  '<form id="add-form">',
  '  <input id="item" placeholder="Something to buy" />',
  "  <button>Add</button>",
  "</form>",
  '<ul id="items"></ul>',
  '<p id="summary"></p>',
]);

const drift = (afterPush: string[]) =>
  js(
    'const list = document.querySelector("#items");',
    'const summary = document.querySelector("#summary");',
    'const input = document.querySelector("#item");',
    'const state = { items: ["Bread"] };',
    "",
    "function render() {",
    '  list.textContent = "";',
    "  for (const item of state.items) {",
    '    const li = document.createElement("li");',
    "    li.textContent = item;",
    "    list.append(li);",
    "  }",
    "  summary.textContent = `Items: ${state.items.length}`;",
    "}",
    "",
    'document.querySelector("#add-form").addEventListener("submit", (event) => {',
    "  event.preventDefault();",
    "  state.items.push(input.value);",
    ...afterPush,
    '  input.value = "";',
    "});",
    "",
    "render();",
  );

const addItem = (value: string) => [
  { type: "input" as const, selector: "#item", value },
  { type: "submit" as const, selector: "#add-form" },
];

const FILTER_PAGE = page(
  "Party jobs",
  [
    '<div id="filters">',
    '  <button data-filter="all">All</button>',
    '  <button data-filter="open">Open</button>',
    '  <button data-filter="done">Done</button>',
    "</div>",
    '<ul id="tasks"></ul>',
  ],
  [".active { background: #1f2933; color: #ffffff; }"],
);

const FILTER_HEAD = [
  'const list = document.querySelector("#tasks");',
  'const filters = document.querySelector("#filters");',
  "const state = {",
  '  filter: "all",',
  "  tasks: [",
  '    { text: "Book the hall", done: true },',
  '    { text: "Send invites", done: false },',
  '    { text: "Order cake", done: false },',
  "  ],",
  "};",
  "",
];

const FILTER_RENDER = [
  "function render() {",
  '  list.textContent = "";',
  "  for (const task of visibleTasks()) {",
  '    const li = document.createElement("li");',
  "    li.textContent = task.text;",
  "    list.append(li);",
  "  }",
  "  for (const button of filters.children) {",
  '    const chosen = button.getAttribute("data-filter") === state.filter;',
  '    button.classList.toggle("active", chosen);',
  "  }",
  "}",
  "",
];

const FILTER_VISIBLE = [
  "function visibleTasks() {",
  '  if (state.filter === "open") {',
  "    return state.tasks.filter((task) => !task.done);",
  "  }",
  '  if (state.filter === "done") {',
  "    return state.tasks.filter((task) => task.done);",
  "  }",
  "  return state.tasks;",
  "}",
  "",
];

const filterListener = (rendered: boolean) => [
  'filters.addEventListener("click", (event) => {',
  '  const button = event.target.closest("button");',
  "  if (!button) {",
  "    return;",
  "  }",
  '  state.filter = button.getAttribute("data-filter");',
  ...(rendered ? ["  render();"] : []),
  "});",
  "",
];

const TOGGLE_PAGE = page(
  "Trip list",
  ['<ul id="tasks"></ul>', '<p id="left"></p>'],
  ["li { cursor: pointer; }", ".done { text-decoration: line-through; color: #7b8794; }"],
);

const toggle = (attr: string, flip: string, call: string) =>
  js(
    'const list = document.querySelector("#tasks");',
    'const left = document.querySelector("#left");',
    "const state = {",
    "  tasks: [",
    '    { text: "Pack lunch", done: false },',
    '    { text: "Fill the bottle", done: false },',
    '    { text: "Charge the lamp", done: true },',
    "  ],",
    "};",
    "",
    "function render() {",
    '  list.textContent = "";',
    "  let open = 0;",
    "  for (let i = 0; i < state.tasks.length; i++) {",
    "    const task = state.tasks[i];",
    '    const li = document.createElement("li");',
    "    li.textContent = task.text;",
    '    li.setAttribute("data-index", i);',
    '    li.classList.toggle("done", task.done);',
    "    list.append(li);",
    "    if (!task.done) {",
    "      open = open + 1;",
    "    }",
    "  }",
    "  left.textContent = `${open} left`;",
    "}",
    "",
    'list.addEventListener("click", (event) => {',
    '  const li = event.target.closest("li");',
    "  if (!li) {",
    "    return;",
    "  }",
    `  const index = Number(li.getAttribute("${attr}"));`,
    `  state.tasks[index].done = ${flip};`,
    `  ${call};`,
    "});",
    "",
    "render();",
  );

export default defineLesson({
  slug: "rendering-from-state",
  track: "the-dom",
  title: "Rendering from state",
  summary:
    "Keep everything a page shows in one state object, rebuild the page from it with a render function, and let event handlers change state and re-render, so the page never drifts away from the data.",
  minutes: 30,
  access: "pro",
  concepts: ["dom", "state", "rendering", "event-delegation", "single-source-of-truth"],
  glossary: ["render", "single-source-of-truth"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-one-source.mdx"),
      example: {
        files: {
          "index.html": page(
            "Counter",
            [
              '<p id="label"></p>',
              '<button id="minus">-1</button>',
              '<button id="plus">+1</button>',
            ],
            [".big { font-size: 2rem; color: #05603a; }"],
          ),
          "main.js": js(
            'const label = document.querySelector("#label");',
            "const state = { count: 8 };",
            "",
            "function render() {",
            "  label.textContent = `Count: ${state.count}`;",
            '  label.classList.toggle("big", state.count >= 10);',
            "}",
            "",
            'document.querySelector("#plus").addEventListener("click", () => {',
            "  state.count = state.count + 1;",
            "  render();",
            "});",
            'document.querySelector("#minus").addEventListener("click", () => {',
            "  state.count = state.count - 1;",
            "  render();",
            "});",
            "",
            "render();",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "render-wins",
        type: "predict",
        prompt:
          "This program changes the label straight on the page, and later calls `render()`. Type the two lines it prints.",
        mode: "dom",
        starter: { "index.html": OVERWRITE_PAGE, "main.js": OVERWRITE },
        solution: { "index.html": OVERWRITE_PAGE, "main.js": OVERWRITE },
        answer: "Count: 99\nCount: 1",
        wrongAnswer: "Count: 99\nCount: 100",
        hints: [
          "Where does `render()` get the number it shows: from the page, or from `state`?",
          "`render()` sets the label from `state.count` alone, so anything written to the page directly is replaced the next time it runs. See the section on one source of truth and [render](/reference/render).",
          "Count: __\nCount: _",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tally-counter",
        type: "code",
        prompt:
          "Write `render()`: show `state.count` in `#count`, and give `#count` the class `negative` only while the count is below 0. Then make the three buttons change `state.count` (+1, -1 and back to 0) and call `render()`.",
        mode: "dom",
        starter: {
          "index.html": TALLY_PAGE,
          "main.js": js(
            ...TALLY_HEAD,
            "// 1. Write render() here.",
            "",
            "// 2. Each button changes state.count, then calls render().",
            "",
            "render();",
          ),
        },
        solution: { "index.html": TALLY_PAGE, "main.js": tally(true) },
        wrongExample: { "index.html": TALLY_PAGE, "main.js": tally(false) },
        checks: [
          {
            type: "dom",
            selector: "#count",
            text: "3",
            events: click("#plus", 3),
            message: "Three clicks on +1 should show 3.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "-2",
            events: click("#minus", 2),
            message: "Two clicks on -1 from the start should show -2.",
          },
          {
            type: "dom",
            selector: "#count",
            class: "negative",
            events: click("#minus", 2),
            message: "Below 0, #count should have the class negative.",
          },
          {
            type: "dom",
            selector: "#count.negative",
            exists: false,
            events: [...click("#minus"), ...click("#plus")],
            message: "Back at 0, the class negative should be gone again.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "0",
            events: [...click("#plus", 2), ...click("#reset")],
            message: "Reset should bring the count back to 0.",
          },
        ],
        hints: [
          "Write `render()` first and check that the page shows 0. Then give each button a listener with two lines: change the state, then render.",
          '`render()` copies `state.count` into the page; `classList.toggle("negative", state.count < 0)` keeps the class right in both directions. See the section on one source of truth and [single source of truth](/reference/single-source-of-truth).',
          'function render() {\n  countText.textContent = _____.count;\n  countText.classList.toggle("negative", state.count _ 0);\n}\ndocument.querySelector("#plus").addEventListener("click", () => {\n  state.count = state.count + 1;\n  ______();\n});',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-rendering-lists.mdx"),
      example: {
        files: {
          "index.html": page("Shopping", [
            '<form id="add-form">',
            '  <input id="item" placeholder="Something to buy" />',
            "  <button>Add</button>",
            "</form>",
            '<ul id="items"></ul>',
            '<p id="total"></p>',
          ]),
          "main.js": js(
            'const saved = localStorage.getItem("items");',
            "const state = {",
            '  items: saved === null ? ["Rice", "Lemons"] : JSON.parse(saved),',
            "};",
            "",
            'const list = document.querySelector("#items");',
            'const total = document.querySelector("#total");',
            'const input = document.querySelector("#item");',
            "",
            "function render() {",
            '  list.textContent = "";',
            "  for (let i = 0; i < state.items.length; i++) {",
            '    const li = document.createElement("li");',
            "    li.textContent = `${state.items[i]} `;",
            '    const button = document.createElement("button");',
            '    button.textContent = "Remove";',
            '    button.setAttribute("data-index", i);',
            "    li.append(button);",
            "    list.append(li);",
            "  }",
            "  total.textContent = `${state.items.length} items`;",
            '  localStorage.setItem("items", JSON.stringify(state.items));',
            "}",
            "",
            'list.addEventListener("click", (event) => {',
            '  const button = event.target.closest("button");',
            "  if (!button) {",
            "    return;",
            "  }",
            '  const index = Number(button.getAttribute("data-index"));',
            "  state.items.splice(index, 1);",
            "  render();",
            "});",
            "",
            'document.querySelector("#add-form").addEventListener("submit", (event) => {',
            "  event.preventDefault();",
            "  state.items.push(input.value);",
            '  input.value = "";',
            "  render();",
            "});",
            "",
            "render();",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "assemble-render",
        type: "order",
        prompt:
          "Put the lines in order, with the right indentation, to make a `render()` that rebuilds the list `list` from `state.items` and then shows how many items there are. One line does not belong.",
        lines: [
          "function render() {",
          '  list.textContent = "";',
          "  for (const item of state.items) {",
          '    const li = document.createElement("li");',
          "    li.textContent = item;",
          "    list.append(li);",
          "  }",
          "  total.textContent = `${state.items.length} items`;",
          "}",
          "  state.items = [];",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8],
          [0, 1, 2, 3, 5, 4, 6, 7, 8],
          [0, 7, 1, 2, 3, 4, 5, 6, 8],
          [0, 7, 1, 2, 3, 5, 4, 6, 8],
          [0, 1, 7, 2, 3, 4, 5, 6, 8],
          [0, 1, 7, 2, 3, 5, 4, 6, 8],
        ],
        checkIndent: true,
        wrongOrder: [0, 2, 3, 4, 5, 6, 1, 7, 8],
        hints: [
          "Before adding the new items, what must happen to the old ones on the page?",
          "Empty the list on the page first, then loop over `state.items` creating one `li` each. Emptying `state.items` instead would throw the data away. See the section on rendering lists and [render](/reference/render).",
          'function render() {\n  list.textContent = "";\n  for (...) {\n    // create, fill, append\n  }\n  total.textContent = ...;\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "drifting-summary",
        type: "fix",
        prompt:
          "Add an item to the shopping list: it appears in the list, but the summary below still says `Items: 1`. The page has drifted away from the state. Fix the submit handler so the whole page always matches `state`.",
        mode: "dom",
        starter: {
          "index.html": DRIFT_PAGE,
          "main.js": drift([
            '  const li = document.createElement("li");',
            "  li.textContent = input.value;",
            "  list.append(li);",
          ]),
        },
        solution: { "index.html": DRIFT_PAGE, "main.js": drift(["  render();"]) },
        checks: [
          {
            type: "dom",
            selector: "#items li",
            count: 2,
            events: addItem("Milk"),
            message: "After adding one item, the list should show two items.",
          },
          {
            type: "dom",
            selector: "#summary",
            text: "Items: 2",
            events: addItem("Milk"),
            message: "After adding one item, the summary should agree with the list.",
          },
          {
            type: "dom",
            selector: "#summary",
            text: "Items: 3",
            events: [...addItem("Milk"), ...addItem("Eggs")],
            message: "After a second item, the summary should count it too.",
          },
        ],
        hints: [
          "Which function already knows how to draw both the list and the summary from `state`?",
          "The handler updates `state` correctly but then edits the page by hand and forgets the summary. Let `render()` draw everything instead. See the section on one source of truth and [single source of truth](/reference/single-source-of-truth).",
          '  state.items.push(input.value);\n  ______();\n  input.value = "";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "filter-view",
        type: "code",
        prompt:
          'Write `visibleTasks()`, which gives back the tasks to show for `state.filter`: every task for `"all"`, the unfinished ones for `"open"` and the finished ones for `"done"`. Then add one click listener on `#filters` that sets `state.filter` from the clicked button\'s `data-filter` attribute and calls `render()`.',
        mode: "dom",
        starter: {
          "index.html": FILTER_PAGE,
          "main.js": js(
            ...FILTER_HEAD,
            "// 1. Write visibleTasks() here.",
            "",
            ...FILTER_RENDER,
            "// 2. One click listener on #filters goes here.",
            "",
            "render();",
          ),
        },
        solution: {
          "index.html": FILTER_PAGE,
          "main.js": js(
            ...FILTER_HEAD,
            "// 1. Write visibleTasks() here.",
            ...FILTER_VISIBLE,
            ...FILTER_RENDER,
            "// 2. One click listener on #filters goes here.",
            ...filterListener(true),
            "render();",
          ),
        },
        wrongExample: {
          "index.html": FILTER_PAGE,
          "main.js": js(
            ...FILTER_HEAD,
            ...FILTER_VISIBLE,
            ...FILTER_RENDER,
            ...filterListener(false),
            "render();",
          ),
        },
        checks: [
          {
            type: "dom",
            selector: "#tasks li",
            count: 3,
            message: "At the start, with the all filter, every task should show.",
          },
          {
            type: "dom",
            selector: "#tasks li",
            count: 1,
            events: click('[data-filter="done"]'),
            message: "After clicking Done, only the finished tasks should show.",
          },
          {
            type: "dom",
            selector: "#tasks li:first-child",
            text: "Send invites",
            events: click('[data-filter="open"]'),
            message: "After clicking Open, the list should start with the first unfinished task.",
          },
          {
            type: "dom",
            selector: "#tasks li",
            count: 3,
            events: [...click('[data-filter="done"]'), ...click('[data-filter="all"]')],
            message: "Clicking All after another filter should show every task again.",
          },
          {
            type: "dom",
            selector: '[data-filter="open"]',
            class: "active",
            events: click('[data-filter="open"]'),
            message: "The button of the chosen filter should be marked active.",
          },
        ],
        hints: [
          "`visibleTasks` only reads `state`; the click listener only changes `state.filter` and calls `render()`.",
          '`state.tasks.filter((task) => !task.done)` keeps the unfinished tasks. In the listener, `event.target.closest("button")` finds the clicked button and `getAttribute("data-filter")` reads its filter. See the section on rendering lists and [event delegation](/reference/event-delegation).',
          'function visibleTasks() {\n  if (state.filter === "open") {\n    return state.tasks.______((task) => !task.done);\n  }\n  // ... "done" ...\n  return state.tasks;\n}\nfilters.addEventListener("click", (event) => {\n  const button = event.target.closest("button");\n  if (!button) {\n    return;\n  }\n  state.filter = button.getAttribute("___________");\n  ______();\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "toggle-done",
        type: "blanks",
        prompt:
          "Clicking a task should switch it between done and not done, and `#left` should count the tasks still to do. Fill in the blanks in the click listener so it reads the task's position, flips that task in `state`, and draws the page again.",
        mode: "dom",
        starter: {
          "index.html": TOGGLE_PAGE,
          "main.js": toggle("{{attr}}", "{{flip}}", "{{call}}"),
        },
        solution: {
          "index.html": TOGGLE_PAGE,
          "main.js": toggle("data-index", "!state.tasks[index].done", "render()"),
        },
        blanks: [
          { id: "attr", answer: "data-index" },
          {
            id: "flip",
            answer: "!state.tasks[index].done",
            accept: ["state.tasks[index].done === false"],
          },
          { id: "call", answer: "render()" },
        ],
        wrongExample: {
          "index.html": TOGGLE_PAGE,
          "main.js": toggle("data-index", "true", "render()"),
        },
        checks: [
          {
            type: "dom",
            selector: "#tasks li:nth-child(1)",
            class: "done",
            events: click("#tasks li:nth-child(1)"),
            message: "Clicking an unfinished task should mark it done.",
          },
          {
            type: "dom",
            selector: "#left",
            text: "1 left",
            events: click("#tasks li:nth-child(1)"),
            message: "After one task is done, #left should count one fewer.",
          },
          {
            type: "dom",
            selector: "#tasks li.done",
            count: 1,
            events: click("#tasks li:nth-child(1)", 2),
            message: "Clicking a task a second time should mark it not done again.",
          },
          {
            type: "dom",
            selector: "#left",
            text: "3 left",
            events: click("#tasks li:nth-child(3)"),
            message: "Clicking a finished task should add it back to the count.",
          },
        ],
        hints: [
          "`render()` stored each task's position on its `li`. Read it, flip the task in `state`, then draw again.",
          "`getAttribute` reads the attribute `render()` set with `setAttribute`. `!` turns `true` into `false` and back. The page only changes when `render()` runs. See the section on rendering lists and [render](/reference/render).",
          'const index = Number(li.getAttribute("____-_____"));\nstate.tasks[index].done = !state.tasks[index].____;\n______();',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "handler-job",
      prompt: "When a page renders from state, what should a click handler do?",
      options: [
        {
          id: "a",
          text: "Change `state`, then call `render()`",
          explanation: "Right. The handler changes the data; render() makes the page match it.",
        },
        {
          id: "b",
          text: "Change the page, then copy the page into `state`",
          explanation: "No. That makes the page the source of truth, which is how drift starts.",
        },
        {
          id: "c",
          text: "Change only the element that was clicked",
          explanation: "No. Other parts that depend on the same data would be left behind.",
        },
        {
          id: "d",
          text: "Call `render()` first, then change `state`",
          explanation: "No. render() would draw the old state, so the page is one step behind.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "derived-total",
      prompt:
        "Why does `render()` work out the total from `state.items` instead of keeping a `total` in state?",
      options: [
        {
          id: "a",
          text: "A value worked out from the items can never disagree with them",
          explanation: "Right. Store only what you cannot work out from something else.",
        },
        {
          id: "b",
          text: "Objects cannot hold numbers",
          explanation: "No. They can; storing it would just be one more thing to keep in step.",
        },
        {
          id: "c",
          text: "`render()` is not allowed to read numbers",
          explanation: "No. render() can read anything in state.",
        },
        {
          id: "d",
          text: "It is faster to count every time",
          explanation: "No. Speed is not the reason; correctness is.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "empty-first",
      prompt: 'Why does a list-rendering `render()` start with `list.textContent = ""`?',
      options: [
        {
          id: "a",
          text: "To remove the old items before adding the current ones",
          explanation: "Right. Otherwise every render would add a second copy of the list.",
        },
        {
          id: "b",
          text: "To empty `state.items`",
          explanation: "No. It only clears the page; the data in state stays.",
        },
        {
          id: "c",
          text: "To remove the list's click listener",
          explanation: "No. The list element and its listener stay; only its children go.",
        },
        {
          id: "d",
          text: "It is not needed; append replaces old items",
          explanation: "No. append adds to the end, so old items would stay.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "forgot-render",
      prompt:
        "The page shows `Count: 2`. A handler runs `state.count = 5;` and does not call `render()`. What does the page show?",
      options: [
        {
          id: "a",
          text: "`Count: 2`",
          explanation: "Right. Changing state does not touch the page until render() runs.",
        },
        {
          id: "b",
          text: "`Count: 5`",
          explanation: "No. Nothing copies the new value to the page by itself.",
        },
        {
          id: "c",
          text: "`Count: 7`",
          explanation:
            "No. The count was set to 5, not increased by 5, and the page is not updated.",
        },
        {
          id: "d",
          text: "An empty label",
          explanation: "No. The page keeps whatever the last render() put there.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "save-where",
      prompt:
        "A page renders from state and saves to localStorage. Where is the safest place to save?",
      options: [
        {
          id: "a",
          text: "In one place every change passes through, such as the end of `render()`",
          explanation: "Right. Then no handler can forget to save.",
        },
        {
          id: "b",
          text: "In each handler, copied by hand",
          explanation: "No. That works until someone adds a handler and forgets the copy.",
        },
        {
          id: "c",
          text: "Only when the page first loads",
          explanation: "No. On load you restore; changes made later would be lost.",
        },
        {
          id: "d",
          text: "Nowhere: state is saved automatically",
          explanation: "No. Variables start again on reload unless you save them.",
        },
      ],
      correct: ["a"],
    },
  ],
});
