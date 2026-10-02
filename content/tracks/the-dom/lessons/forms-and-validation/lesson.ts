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
    "      label { display: block; margin: 8px 0; }",
    "      input, select, button { font: inherit; padding: 4px 8px; }",
    ...css.map((line) => `      ${line}`),
    "    </style>",
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
  );

const BIKE_PAGE = page("Bike hire", [
  '<form id="hire">',
  '  <label for="hours">Hours</label>',
  '  <select id="hours">',
  '    <option value="1">1 hour</option>',
  '    <option value="2">2 hours</option>',
  '    <option value="4">4 hours</option>',
  "  </select>",
  '  <label><input id="helmet" type="checkbox" /> Helmet</label>',
  "</form>",
  '<p id="total"></p>',
]);

const BIKE_HEAD = [
  'const hours = document.querySelector("#hours");',
  'const helmet = document.querySelector("#helmet");',
  'const total = document.querySelector("#total");',
  "",
];

const PACK_PAGE = page("Packing list", [
  '<form id="pack">',
  '  <input id="thing" placeholder="Something to pack" />',
  "  <button>Add</button>",
  "</form>",
  '<ul id="packing"></ul>',
]);

const packing = (readInside: boolean) =>
  js(
    'const form = document.querySelector("#pack");',
    'const input = document.querySelector("#thing");',
    'const list = document.querySelector("#packing");',
    ...(readInside ? [] : ["const text = input.value;"]),
    "",
    'form.addEventListener("submit", (event) => {',
    "  event.preventDefault();",
    ...(readInside ? ["  const text = input.value;"] : []),
    '  const item = document.createElement("li");',
    "  item.textContent = text;",
    "  list.append(item);",
    '  input.value = "";',
    "});",
  );

const CLUB_PAGE = page(
  "Join the club",
  [
    '<form id="club">',
    '  <label for="username">Choose a username</label>',
    '  <input id="username" />',
    "  <button>Join</button>",
    "</form>",
    '<p id="message"></p>',
    '<ul id="members"></ul>',
  ],
  ["#message { color: #b42318; }"],
);

const CLUB_HEAD = [
  'const form = document.querySelector("#club");',
  'const input = document.querySelector("#username");',
  'const message = document.querySelector("#message");',
  'const members = document.querySelector("#members");',
  "",
  'form.addEventListener("submit", (event) => {',
  "  event.preventDefault();",
];

const club = (body: string[]) => js(...CLUB_HEAD, ...body.map((l) => `  ${l}`), "});");

const CLUB_RULES = [
  "const username = input.value.trim();",
  "if (username.length < 3) {",
  '  message.textContent = "Use at least 3 characters.";',
];

const CLUB_ADD = [
  'message.textContent = "";',
  'const item = document.createElement("li");',
  "item.textContent = username;",
  "members.append(item);",
  'input.value = "";',
];

const JOIN_PAGE = page("Newsletter", [
  '<label for="email">Email address</label>',
  '<input id="email" />',
  '<button id="join" disabled>Join</button>',
]);

const joinCode = (event: string, method: string, value: string) =>
  js(
    'const email = document.querySelector("#email");',
    'const join = document.querySelector("#join");',
    "",
    `email.addEventListener("${event}", () => {`,
    `  const looksRight = email.value.${method}("@");`,
    `  join.disabled = ${value};`,
    "});",
  );

const ALWAYS_TEXT = js(
  'const age = document.querySelector("#age");',
  'const agree = document.querySelector("#agree");',
  "console.log(age.value + 1);",
  "console.log(Number(age.value) + 1);",
  "console.log(agree.value);",
  "console.log(agree.checked);",
);

const ALWAYS_TEXT_PAGE = page("Two controls", [
  '<label>Age <input id="age" type="number" value="7" /></label>',
  '<label><input id="agree" type="checkbox" /> I agree</label>',
]);

export default defineLesson({
  slug: "forms-and-validation",
  track: "the-dom",
  title: "Forms and validation",
  summary:
    "Read text boxes, drop-down lists and checkboxes, handle the submit event with preventDefault, show validation messages and keep a button disabled until the input is acceptable.",
  minutes: 30,
  access: "pro",
  concepts: ["dom", "forms", "events", "submit-event", "prevent-default", "validation"],
  glossary: ["form", "prevent-default", "validation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-reading-controls.mdx"),
      example: {
        files: {
          "index.html": page("Tea order", [
            '<form id="order">',
            '  <label>Cup <select id="cup">',
            '    <option value="Small">Small</option>',
            '    <option value="Large">Large</option>',
            "  </select></label>",
            '  <label>Sugars <input id="sugar" type="number" value="1" min="0" max="5" /></label>',
            '  <label><input id="milk" type="checkbox" /> Milk</label>',
            "</form>",
            '<p id="summary"></p>',
          ]),
          "main.js": js(
            'const cup = document.querySelector("#cup");',
            'const sugar = document.querySelector("#sugar");',
            'const milk = document.querySelector("#milk");',
            'const summary = document.querySelector("#summary");',
            "",
            "function showSummary() {",
            "  const sugars = Number(sugar.value);",
            '  const extra = milk.checked ? "with milk" : "no milk";',
            "  summary.textContent = `${cup.value} tea, ${extra}, ${sugars} sugars.`;",
            "}",
            "",
            'cup.addEventListener("change", showSummary);',
            'milk.addEventListener("change", showSummary);',
            'sugar.addEventListener("input", showSummary);',
            "showSummary();",
            "console.log(typeof sugar.value, typeof Number(sugar.value));",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "always-text",
        type: "predict",
        prompt:
          "The page has a number box holding `7` and a checkbox that is not ticked. Type the four lines the program prints, then run it to check.",
        mode: "dom",
        starter: { "index.html": ALWAYS_TEXT_PAGE, "main.js": ALWAYS_TEXT },
        solution: { "index.html": ALWAYS_TEXT_PAGE, "main.js": ALWAYS_TEXT },
        answer: "71\n8\non\nfalse",
        wrongAnswer: "8\n8\nfalse\nfalse",
        hints: [
          "Ask what type `value` gives you, even in a number box.",
          "A control's `value` is always a string, so `+ 1` joins text. A checkbox's `value` is `\"on\"` whether or not it is ticked; `checked` holds `true` or `false`. See the section on reading controls and [form](/reference/form).",
          "7_\n_\no_\nfa___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bike-hire",
        type: "code",
        prompt:
          "A bike hire form has a drop-down `#hours` (1, 2 or 4 hours) and a checkbox `#helmet`. Write a function `updateTotal()` that shows `Total: ` and the price in `#total`. The price is 6 for each hour, plus 2 when the helmet box is ticked, so 2 hours with a helmet shows `Total: 14`. Call it whenever either control changes, and once when the page loads.",
        mode: "dom",
        starter: {
          "index.html": BIKE_PAGE,
          "main.js": js(
            ...BIKE_HEAD,
            "// Write updateTotal() here: 6 for each hour, plus 2 for a helmet.",
            "",
            "// Call it when either control changes, and once now.",
          ),
        },
        solution: {
          "index.html": BIKE_PAGE,
          "main.js": js(
            ...BIKE_HEAD,
            "// Write updateTotal() here: 6 for each hour, plus 2 for a helmet.",
            "function updateTotal() {",
            "  let price = Number(hours.value) * 6;",
            "  if (helmet.checked) {",
            "    price = price + 2;",
            "  }",
            "  total.textContent = `Total: ${price}`;",
            "}",
            "",
            "// Call it when either control changes, and once now.",
            'hours.addEventListener("change", updateTotal);',
            'helmet.addEventListener("change", updateTotal);',
            "updateTotal();",
          ),
        },
        wrongExample: {
          "index.html": BIKE_PAGE,
          "main.js": js(
            ...BIKE_HEAD,
            "function updateTotal() {",
            "  const helmetCost = helmet.value ? 2 : 0;",
            "  total.textContent = `Total: ${Number(hours.value) * 6 + helmetCost}`;",
            "}",
            "",
            'hours.addEventListener("change", updateTotal);',
            'helmet.addEventListener("change", updateTotal);',
            "updateTotal();",
          ),
        },
        checks: [
          {
            type: "dom",
            selector: "#total",
            text: "Total: 6",
            message:
              "When the page loads, #total should show the price for 1 hour with the helmet box unticked.",
          },
          {
            type: "dom",
            selector: "#total",
            text: "Total: 24",
            events: [{ type: "change", selector: "#hours", value: "4" }],
            message: "Choosing 4 hours should update #total to the price for 4 hours.",
          },
          {
            type: "dom",
            selector: "#total",
            text: "Total: 8",
            events: [{ type: "change", selector: "#helmet", value: "true" }],
            message: "Ticking the helmet box should add 2 to the price.",
          },
          {
            type: "dom",
            selector: "#total",
            text: "Total: 14",
            events: [
              { type: "change", selector: "#hours", value: "2" },
              { type: "change", selector: "#helmet", value: "true" },
            ],
            message: "With 2 hours and a helmet, #total should show the combined price.",
          },
        ],
        hints: [
          "Read both controls inside `updateTotal`, work out the price, then set the text of `#total`.",
          '`hours.value` is a string such as `"2"`; `Number()` turns it into a number. Use `helmet.checked`, not `helmet.value`, to see whether the box is ticked. Both controls fire `change`. See the section on reading controls and [form](/reference/form).',
          'function updateTotal() {\n  let price = Number(hours.______) * 6;\n  if (helmet._______) {\n    price = price + 2;\n  }\n  total.textContent = `Total: ${_____}`;\n}\nhours.addEventListener("______", updateTotal);\nhelmet.addEventListener("______", updateTotal);\nupdateTotal();',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-submitting.mdx"),
      example: {
        files: {
          "index.html": page("Plant log", [
            '<form id="plant-form">',
            '  <input id="plant" name="plant" placeholder="Plant name" />',
            "  <button>Add</button>",
            "</form>",
            '<ul id="plants"></ul>',
          ]),
          "main.js": js(
            'const form = document.querySelector("#plant-form");',
            'const input = document.querySelector("#plant");',
            'const list = document.querySelector("#plants");',
            "",
            'form.addEventListener("submit", (event) => {',
            "  event.preventDefault();",
            "  const data = new FormData(form);",
            '  console.log("FormData says:", data.get("plant"));',
            '  const item = document.createElement("li");',
            "  item.textContent = input.value;",
            "  list.append(item);",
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
        id: "packing-list",
        type: "fix",
        prompt:
          "Type something into the box and press Add: a new item appears in the packing list, but it is always blank. Find out why and fix it, changing as little as you can.",
        mode: "dom",
        starter: { "index.html": PACK_PAGE, "main.js": packing(false) },
        solution: { "index.html": PACK_PAGE, "main.js": packing(true) },
        checks: [
          {
            type: "dom",
            selector: "#packing li",
            count: 1,
            events: [
              { type: "input", selector: "#thing", value: "Tent" },
              { type: "submit", selector: "#pack" },
            ],
            message: "Sending the form once should add one item to the list.",
          },
          {
            type: "dom",
            selector: "#packing li",
            text: "Tent",
            events: [
              { type: "input", selector: "#thing", value: "Tent" },
              { type: "submit", selector: "#pack" },
            ],
            message: "The new item should show what was typed in the box when the form was sent.",
          },
          {
            type: "dom",
            selector: "#packing li:nth-child(2)",
            text: "Torch",
            events: [
              { type: "input", selector: "#thing", value: "Tent" },
              { type: "submit", selector: "#pack" },
              { type: "input", selector: "#thing", value: "Torch" },
              { type: "submit", selector: "#pack" },
            ],
            message: "A second entry should show the second thing typed.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "preventDefault" },
            message: "Keep `event.preventDefault()` in the submit handler so the page stays put.",
          },
        ],
        hints: [
          "When does the line that reads `input.value` run: when the page loads, or when the form is sent?",
          "Code outside the handler runs once, as the page loads, while the box is still empty. Read the box inside the submit handler, which runs each time the form is sent. See the section on submitting a form and [preventDefault](/reference/prevent-default).",
          'form.addEventListener("submit", (event) => {\n  event.preventDefault();\n  const text = _____.value;\n  // ...\n});',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-validation.mdx"),
      example: {
        files: {
          "index.html": page(
            "Pick a number",
            [
              '<form id="pick">',
              '  <label for="number">A number from 1 to 10</label>',
              '  <input id="number" />',
              '  <button id="go">Check</button>',
              "</form>",
              '<p id="error"></p>',
              '<p id="result"></p>',
            ],
            ["#error { color: #b42318; }"],
          ),
          "main.js": js(
            'const form = document.querySelector("#pick");',
            'const input = document.querySelector("#number");',
            'const go = document.querySelector("#go");',
            'const error = document.querySelector("#error");',
            'const result = document.querySelector("#result");',
            "",
            "go.disabled = true;",
            'input.addEventListener("input", () => {',
            '  go.disabled = input.value.trim() === "";',
            "});",
            "",
            'form.addEventListener("submit", (event) => {',
            "  event.preventDefault();",
            "  const n = Number(input.value.trim());",
            "  if (Number.isNaN(n)) {",
            '    error.textContent = "Use digits, such as 7.";',
            "    return;",
            "  }",
            "  if (n < 1 || n > 10) {",
            '    error.textContent = "Pick a number from 1 to 10.";',
            "    return;",
            "  }",
            '  error.textContent = "";',
            "  result.textContent = `You picked ${n}.`;",
            "});",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "join-the-club",
        type: "code",
        prompt:
          "Finish the submit handler. Trim the username first. If it has fewer than 3 characters, show `Use at least 3 characters.` in `#message` and stop. If it contains a space, show `Leave out spaces.` and stop. Otherwise clear the message and add the username to `#members` as a new list item.",
        mode: "dom",
        starter: {
          "index.html": CLUB_PAGE,
          "main.js": club([
            "// 1. Read and trim the username.",
            "// 2. Fewer than 3 characters: show the message and stop.",
            "// 3. A space inside: show the message and stop.",
            "// 4. Otherwise: clear the message and add a list item.",
          ]),
        },
        solution: {
          "index.html": CLUB_PAGE,
          "main.js": club([
            ...CLUB_RULES,
            "  return;",
            "}",
            'if (username.includes(" ")) {',
            '  message.textContent = "Leave out spaces.";',
            "  return;",
            "}",
            ...CLUB_ADD,
          ]),
        },
        wrongExample: {
          "index.html": CLUB_PAGE,
          "main.js": club([
            ...CLUB_RULES,
            "}",
            'if (username.includes(" ")) {',
            '  message.textContent = "Leave out spaces.";',
            "}",
            ...CLUB_ADD,
          ]),
        },
        checks: [
          {
            type: "dom",
            selector: "#message",
            text: "Use at least 3 characters.",
            events: [
              { type: "input", selector: "#username", value: "Al" },
              { type: "submit", selector: "#club" },
            ],
            message: "A username that is too short should show the length message.",
          },
          {
            type: "dom",
            selector: "#members li",
            count: 0,
            events: [
              { type: "input", selector: "#username", value: "Al" },
              { type: "submit", selector: "#club" },
            ],
            message: "A username that breaks a rule should not be added to the list.",
          },
          {
            type: "dom",
            selector: "#message",
            text: "Leave out spaces.",
            events: [
              { type: "input", selector: "#username", value: "sea otter" },
              { type: "submit", selector: "#club" },
            ],
            message: "A username with a space inside should show the spaces message.",
          },
          {
            type: "dom",
            selector: "#members li",
            text: "Priya",
            events: [
              { type: "input", selector: "#username", value: "  Priya " },
              { type: "submit", selector: "#club" },
            ],
            message: "A good username should be added to the list, without the spaces around it.",
          },
          {
            type: "dom",
            selector: "#message",
            text: "",
            events: [
              { type: "input", selector: "#username", value: "Al" },
              { type: "submit", selector: "#club" },
              { type: "input", selector: "#username", value: "Priya" },
              { type: "submit", selector: "#club" },
            ],
            message: "After a good username, the old message should be cleared.",
          },
        ],
        hints: [
          "Check the rules one at a time, in the order the task gives, and stop as soon as one fails.",
          '`trim()` removes the spaces at the ends; `.length` and `.includes(" ")` test the rules. A `return` inside the handler ends it early, so nothing below runs. See the section on checking input and [validation](/reference/validation).',
          'const username = input.value.____();\nif (username.length < _) {\n  message.textContent = "Use at least 3 characters.";\n  ______;\n}\nif (username.________(" ")) {\n  message.textContent = "Leave out spaces.";\n  ______;\n}\nmessage.textContent = "";\nconst item = document.createElement("li");\nitem.textContent = username;\nmembers.append(item);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "enable-join",
        type: "blanks",
        prompt:
          "The Join button starts disabled. Fill in the blanks so that, as the person types, the button is enabled only while the address contains an `@`.",
        mode: "dom",
        starter: {
          "index.html": JOIN_PAGE,
          "main.js": joinCode("{{event}}", "{{method}}", "{{flip}}looksRight"),
        },
        solution: {
          "index.html": JOIN_PAGE,
          "main.js": joinCode("input", "includes", "!looksRight"),
        },
        blanks: [
          { id: "event", answer: "input" },
          { id: "method", answer: "includes" },
          { id: "flip", answer: "!" },
        ],
        wrongExample: {
          "index.html": JOIN_PAGE,
          "main.js": joinCode("input", "includes", "looksRight"),
        },
        checks: [
          {
            type: "dom",
            selector: "#join",
            attribute: { name: "disabled" },
            message: "Before anything is typed, the Join button should be disabled.",
          },
          {
            type: "dom",
            selector: "#join[disabled]",
            exists: false,
            events: [{ type: "input", selector: "#email", value: "sam@example.org" }],
            message: "Once the address contains an @, the Join button should be enabled.",
          },
          {
            type: "dom",
            selector: "#join",
            attribute: { name: "disabled" },
            events: [
              { type: "input", selector: "#email", value: "sam@example.org" },
              { type: "input", selector: "#email", value: "sam" },
            ],
            message: "Deleting the @ again should disable the button again.",
          },
        ],
        hints: [
          "Which event fires on every keystroke? And should `disabled` be true when the address looks right, or when it does not?",
          "The `input` event fires each time the text changes. `includes` tells you whether a string contains some text. `disabled` must be `true` to switch the button off, so it is the opposite of `looksRight`: `!` flips a boolean. See the section on checking input and [validation](/reference/validation).",
          'email.addEventListener("_____", () => {\n  const looksRight = email.value.________("@");\n  join.disabled = _looksRight;\n});',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "number-box-value",
      prompt: "A number box shows `12`. What is `typeof box.value`?",
      options: [
        {
          id: "a",
          text: '`"string"`',
          explanation: "Right. A control's value is always text; use `Number()` to get a number.",
        },
        {
          id: "b",
          text: '`"number"`',
          explanation:
            'No. Even `type="number"` only changes the keyboard and the arrows; `value` is still a string.',
        },
        {
          id: "c",
          text: '`"boolean"`',
          explanation: "No. Only a checkbox's `checked` property is a boolean.",
        },
        {
          id: "d",
          text: '`"undefined"`',
          explanation: "No. Every input has a `value`; an empty one holds the empty string.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "is-it-ticked",
      prompt: "Which expression tells you whether the checkbox `box` is ticked?",
      options: [
        {
          id: "a",
          text: "`box.checked`",
          explanation: "Right. It is `true` when ticked and `false` when not.",
        },
        {
          id: "b",
          text: "`box.value`",
          explanation: 'No. A checkbox\'s value is `"on"` either way, so it is always truthy.',
        },
        {
          id: "c",
          text: "`box.ticked`",
          explanation: "No. There is no `ticked` property, so this is `undefined`.",
        },
        {
          id: "d",
          text: "`box.textContent`",
          explanation: "No. An input has no text inside it; this is the empty string.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "why-prevent-default",
      prompt: "Why does a submit handler usually start with `event.preventDefault()`?",
      options: [
        {
          id: "a",
          text: "It stops the browser from sending the form and loading a new page",
          explanation:
            "Right. Without it, the default action reloads the page and your changes are lost.",
        },
        {
          id: "b",
          text: "It stops the handler from running twice",
          explanation: "No. It cancels the browser's own reaction, not your code.",
        },
        {
          id: "c",
          text: "It empties every box in the form",
          explanation: "No. `form.reset()` does that.",
        },
        {
          id: "d",
          text: "It checks the form's input for mistakes",
          explanation: "No. Validation is code you write yourself.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "submit-not-click",
      prompt: "Why listen for `submit` on the form instead of `click` on its button?",
      options: [
        {
          id: "a",
          text: "The submit event covers every way of sending the form, including the Enter key",
          explanation: "Right. One handler deals with the button and the keyboard alike.",
        },
        {
          id: "b",
          text: "Buttons inside a form cannot have click listeners",
          explanation:
            "No. They can; it is just not the one place every submission passes through.",
        },
        {
          id: "c",
          text: "The submit event fires on every keystroke",
          explanation: "No. That is the `input` event.",
        },
        {
          id: "d",
          text: "A click listener cannot call `preventDefault()`",
          explanation: "No. Any listener can; the point is catching every way of sending.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "return-after-message",
      prompt:
        "In a submit handler, a rule fails and you show a message. Why write `return` right after it?",
      options: [
        {
          id: "a",
          text: "So the rest of the handler, which uses the value, does not run",
          explanation: "Right. An early return stops bad input from being used.",
        },
        {
          id: "b",
          text: "So the message is shown in red",
          explanation: "No. Colour comes from CSS, not from `return`.",
        },
        {
          id: "c",
          text: "So the page reloads and the person can try again",
          explanation: "No. `return` only ends the function; the page stays.",
        },
        {
          id: "d",
          text: "It is not needed: showing a message stops the handler",
          explanation:
            "No. Setting `textContent` is an ordinary line; the code after it still runs.",
        },
      ],
      correct: ["a"],
    },
  ],
});
