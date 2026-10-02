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
    "      input, button { font: inherit; padding: 4px 8px; margin: 2px; }",
    ...css.map((line) => `      ${line}`),
    "    </style>",
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
  );

const LIVES = js(
  'localStorage.setItem("lives", 2);',
  'localStorage.setItem("lives", 5);',
  'console.log(localStorage.getItem("lives") + 1);',
  'localStorage.removeItem("lives");',
  'console.log(localStorage.getItem("lives"));',
);

const WELCOME_PAGE = page("Welcome", [
  '<p id="greeting"></p>',
  '<input id="name" placeholder="Your name" />',
  '<button id="save">Save</button>',
  '<button id="forget">Forget me</button>',
]);

const WELCOME_HEAD = [
  "// Hoist starts every run with empty storage. This line plays",
  "// the part of an earlier visit that saved a name.",
  'localStorage.setItem("visitor", "Noor");',
  "",
  'const greeting = document.querySelector("#greeting");',
  'const nameBox = document.querySelector("#name");',
  "",
];

const welcome = (missing: string) =>
  js(
    ...WELCOME_HEAD,
    "function showGreeting() {",
    '  const saved = localStorage.getItem("visitor");',
    `  if (saved === ${missing}) {`,
    '    greeting.textContent = "Hello, stranger!";',
    "  } else {",
    "    greeting.textContent = `Welcome back, ${saved}!`;",
    "  }",
    "}",
    "",
    "showGreeting();",
    "",
    'document.querySelector("#save").addEventListener("click", () => {',
    '  localStorage.setItem("visitor", nameBox.value.trim());',
    "  showGreeting();",
    "});",
    "",
    'document.querySelector("#forget").addEventListener("click", () => {',
    '  localStorage.removeItem("visitor");',
    "  showGreeting();",
    "});",
  );

const SETTINGS_HEAD = ['const settings = { theme: "dark", fontSize: 18, sounds: false };', ""];

const FAVS_PAGE = page("Favourite fruit", [
  '<form id="fav-form">',
  '  <input id="fruit" placeholder="A fruit" />',
  "  <button>Add</button>",
  "</form>",
  '<ul id="favs"></ul>',
]);

const favs = (restore: string) =>
  js(
    "// This line plays the part of an earlier visit that saved two favourites.",
    'localStorage.setItem("favs", JSON.stringify(["Fig", "Kiwi"]));',
    "",
    'const list = document.querySelector("#favs");',
    'const saved = localStorage.getItem("favs");',
    `const favs = saved === null ? [] : ${restore};`,
    "",
    "function show() {",
    '  list.textContent = "";',
    "  for (const fav of favs) {",
    '    const li = document.createElement("li");',
    "    li.textContent = fav;",
    "    list.append(li);",
    "  }",
    "}",
    "",
    'document.querySelector("#fav-form").addEventListener("submit", (event) => {',
    "  event.preventDefault();",
    '  const input = document.querySelector("#fruit");',
    "  favs.push(input.value);",
    '  localStorage.setItem("favs", JSON.stringify(favs));',
    '  input.value = "";',
    "  show();",
    "});",
    "",
    "show();",
  );

const BEST_PAGE = page("Best score", [
  '<p id="best"></p>',
  '<label>Score <input id="score" type="number" /></label>',
  '<button id="record">Record</button>',
]);

const best = (convert: string, get: string, key: string, set: string) =>
  js(
    "// This line plays the part of an earlier visit with a best score of 40.",
    'localStorage.setItem("best", "40");',
    "",
    'const bestText = document.querySelector("#best");',
    'const scoreBox = document.querySelector("#score");',
    `let best = ${convert}(localStorage.${get}("${key}"));`,
    "bestText.textContent = `Best: ${best}`;",
    "",
    'document.querySelector("#record").addEventListener("click", () => {',
    "  const score = Number(scoreBox.value);",
    "  if (score > best) {",
    "    best = score;",
    `    localStorage.${set}("best", score);`,
    '    bestText.textContent = `Best: ${localStorage.getItem("best")}`;',
    "  }",
    "});",
  );

export default defineLesson({
  slug: "local-storage",
  track: "the-dom",
  title: "Saving data with localStorage",
  summary:
    "Save, read and remove values with localStorage, store objects and arrays with a JSON round trip, and restore saved data when the page loads.",
  minutes: 25,
  access: "pro",
  concepts: ["dom", "local-storage", "persistence", "json"],
  glossary: ["local-storage", "persistence"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-saving.mdx"),
      example: {
        files: {
          "main.js": js(
            'localStorage.setItem("visits", 3);',
            'const visits = localStorage.getItem("visits");',
            "console.log(visits, typeof visits);",
            "console.log(Number(visits) + 1);",
            'console.log(localStorage.getItem("nickname"));',
            'localStorage.removeItem("visits");',
            'console.log(localStorage.getItem("visits"));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stored-as-text",
        type: "predict",
        prompt: "Read the program and type the two lines it prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": LIVES },
        solution: { "main.js": LIVES },
        answer: "51\nnull",
        wrongAnswer: "6\nundefined",
        hints: [
          "What type is the value `getItem` gives back? And what is left after `removeItem`?",
          'localStorage stores strings, so `5` comes back as `"5"` and `+ 1` joins text. The second `setItem` replaced the first. A key that holds nothing gives `null`. See the section on saving and reading and [localStorage](/reference/local-storage).',
          "5_\nn___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "welcome-back",
        type: "code",
        prompt:
          "Write `showGreeting()`. It reads the name saved under the key `visitor` and shows `Welcome back, Noor!` (with the saved name) in `#greeting`, or `Hello, stranger!` when nothing is saved. Call it once when the page loads. Then make Save store the trimmed name from the box under `visitor`, and make Forget me remove it. Both buttons call `showGreeting()` afterwards.",
        mode: "dom",
        starter: {
          "index.html": WELCOME_PAGE,
          "main.js": js(
            ...WELCOME_HEAD,
            "// Write showGreeting() and call it.",
            "",
            "// Then add click listeners to #save and #forget.",
          ),
        },
        solution: { "index.html": WELCOME_PAGE, "main.js": welcome("null") },
        wrongExample: { "index.html": WELCOME_PAGE, "main.js": welcome("undefined") },
        checks: [
          {
            type: "dom",
            selector: "#greeting",
            text: "Welcome back, Noor!",
            message:
              "When the page loads, #greeting should welcome back the visitor saved earlier.",
          },
          {
            type: "dom",
            selector: "#greeting",
            text: "Welcome back, Kai!",
            events: [
              { type: "input", selector: "#name", value: " Kai " },
              { type: "click", selector: "#save" },
            ],
            message:
              "After Save, the greeting should use the newly saved name, without extra spaces.",
          },
          {
            type: "dom",
            selector: "#greeting",
            text: "Hello, stranger!",
            events: [{ type: "click", selector: "#forget" }],
            message: "After Forget me, nothing is saved, so the greeting should be for a stranger.",
          },
        ],
        hints: [
          "Write `showGreeting` first: read the key, then choose between the two greetings.",
          '`localStorage.getItem("visitor")` gives the saved string, or `null` (not `undefined`) when there is none. `setItem(key, value)` saves and `removeItem(key)` deletes. See the section on saving and reading and [localStorage](/reference/local-storage).',
          'function showGreeting() {\n  const saved = localStorage._______("visitor");\n  if (saved === ____) {\n    greeting.textContent = "Hello, stranger!";\n  } else {\n    greeting.textContent = `Welcome back, ${saved}!`;\n  }\n}\nshowGreeting();',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-objects-and-restoring.mdx"),
      example: {
        files: {
          "index.html": page("Notes", [
            '<form id="note-form">',
            '  <input id="note" placeholder="A note" />',
            "  <button>Add</button>",
            "</form>",
            '<ul id="notes"></ul>',
            '<p>Saved text: <code id="raw"></code></p>',
          ]),
          "main.js": js(
            'const saved = localStorage.getItem("notes");',
            'const notes = saved === null ? ["Water the basil"] : JSON.parse(saved);',
            "",
            'const list = document.querySelector("#notes");',
            'const raw = document.querySelector("#raw");',
            "",
            "function show() {",
            '  list.textContent = "";',
            "  for (const note of notes) {",
            '    const li = document.createElement("li");',
            "    li.textContent = note;",
            "    list.append(li);",
            "  }",
            '  raw.textContent = localStorage.getItem("notes");',
            "}",
            "",
            'document.querySelector("#note-form").addEventListener("submit", (event) => {',
            "  event.preventDefault();",
            '  const input = document.querySelector("#note");',
            "  notes.push(input.value);",
            '  localStorage.setItem("notes", JSON.stringify(notes));',
            '  input.value = "";',
            "  show();",
            "});",
            "",
            "show();",
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "save-settings",
        type: "code",
        prompt:
          "Save the `settings` object in localStorage under the key `settings`. Then read it back from storage into a `const` called `restored`, so that `restored` is an object again, and print `restored.fontSize + 2`.",
        mode: "console",
        starter: {
          "main.js": js(
            ...SETTINGS_HEAD,
            '// 1. Save settings under the key "settings".',
            "// 2. Read it back into a const called restored.",
            "// 3. Print restored.fontSize + 2.",
          ),
        },
        solution: {
          "main.js": js(
            ...SETTINGS_HEAD,
            '// 1. Save settings under the key "settings".',
            'localStorage.setItem("settings", JSON.stringify(settings));',
            "// 2. Read it back into a const called restored.",
            'const restored = JSON.parse(localStorage.getItem("settings"));',
            "// 3. Print restored.fontSize + 2.",
            "console.log(restored.fontSize + 2);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SETTINGS_HEAD,
            'localStorage.setItem("settings", settings);',
            'const restored = JSON.parse(localStorage.getItem("settings"));',
            "console.log(restored.fontSize + 2);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "restored",
            expected: { theme: "dark", fontSize: 18, sounds: false },
            message: "restored should be an object holding the same three settings.",
          },
          {
            type: "value",
            name: "restored.fontSize",
            expected: 18,
            message: "restored.fontSize should be a number again, not text.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "20",
            message: "The console should show the font size plus 2.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "getItem", object: "localStorage" },
            message: "Read restored back from localStorage, not from the settings variable.",
          },
        ],
        hints: [
          "Objects cannot go into localStorage as they are. What turns an object into a string, and back?",
          "`JSON.stringify(settings)` makes a string to save; `JSON.parse(text)` turns the string you read back into an object. See the section on objects and restoring and [localStorage](/reference/local-storage).",
          'localStorage.setItem("settings", JSON._________(settings));\nconst restored = JSON._____(localStorage.getItem("settings"));\nconsole.log(restored.fontSize + 2);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "favourites-list",
        type: "fix",
        prompt:
          "An earlier visit saved two favourite fruits, but when the page loads the list shows one strange character per line, and adding a fruit fails. Find the bug in how the saved data is restored and fix it.",
        mode: "dom",
        starter: { "index.html": FAVS_PAGE, "main.js": favs("saved") },
        solution: { "index.html": FAVS_PAGE, "main.js": favs("JSON.parse(saved)") },
        checks: [
          {
            type: "dom",
            selector: "#favs li",
            count: 2,
            message: "When the page loads, the list should show the two saved favourites.",
          },
          {
            type: "dom",
            selector: "#favs li:first-child",
            text: "Fig",
            message: "The first item should be the first saved fruit, as a whole word.",
          },
          {
            type: "dom",
            selector: "#favs li:nth-child(3)",
            text: "Plum",
            events: [
              { type: "input", selector: "#fruit", value: "Plum" },
              { type: "submit", selector: "#fav-form" },
            ],
            message: "Adding a fruit should put it at the end of the list.",
          },
        ],
        hints: [
          "What type does `localStorage.getItem` give back, and what does a `for...of` loop do with that type?",
          'The saved value is the JSON text `["Fig","Kiwi"]`, a string, so the loop walks its characters and `push` does not exist. `JSON.parse` turns the text back into an array. See the section on objects and restoring and [persistence](/reference/persistence).',
          "const favs = saved === null ? [] : JSON._____(saved);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "best-score",
        type: "blanks",
        prompt:
          "An earlier visit saved a best score of 40. Fill in the blanks so the page shows the saved best when it loads, and saves a new best when a higher score is recorded.",
        mode: "dom",
        starter: {
          "index.html": BEST_PAGE,
          "main.js": best("{{convert}}", "{{get}}", "best", "{{set}}"),
        },
        solution: {
          "index.html": BEST_PAGE,
          "main.js": best("Number", "getItem", "best", "setItem"),
        },
        blanks: [
          { id: "convert", answer: "Number" },
          { id: "get", answer: "getItem" },
          { id: "set", answer: "setItem" },
        ],
        wrongExample: {
          "index.html": BEST_PAGE,
          "main.js": best("Number", "getItem", "Best", "setItem"),
        },
        checks: [
          {
            type: "dom",
            selector: "#best",
            text: "Best: 40",
            message: "When the page loads, #best should show the best score saved earlier.",
          },
          {
            type: "dom",
            selector: "#best",
            text: "Best: 55",
            events: [
              { type: "input", selector: "#score", value: "55" },
              { type: "click", selector: "#record" },
            ],
            message: "A higher score should be saved, and #best shows what is now in storage.",
          },
          {
            type: "dom",
            selector: "#best",
            text: "Best: 40",
            events: [
              { type: "input", selector: "#score", value: "9" },
              { type: "click", selector: "#record" },
            ],
            message: "A lower score should leave the best as it was.",
          },
        ],
        hints: [
          "One blank reads from storage, one writes to it, and one turns text into a number.",
          '`getItem(key)` reads, `setItem(key, value)` writes, and `Number()` turns the saved text `"40"` into the number 40 so it can be compared. See the section on saving and reading and [localStorage](/reference/local-storage).',
          'let best = N_____(localStorage.g______("best"));\n// ...\nlocalStorage.s______("best", score);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "storage-facts",
        type: "choice",
        prompt: "Choose every statement about localStorage that is true.",
        question: {
          id: "storage-facts",
          prompt: "Which statements about localStorage are true? Choose all that apply.",
          options: [
            {
              id: "a",
              text: "Saved values are still there after the page reloads.",
              explanation: "True. That is the point of localStorage: data persists between visits.",
            },
            {
              id: "b",
              text: "`getItem` gives back `null` for a key that was never saved.",
              explanation: "True. Check for null before using a value you read.",
            },
            {
              id: "c",
              text: '`setItem("count", 5)` stores a number, so `getItem("count") + 1` is `6`.',
              explanation:
                'False. The 5 is stored as the string "5", so adding 1 joins text and gives "51".',
            },
            {
              id: "d",
              text: "To save an object, turn it into a string with `JSON.stringify` first.",
              explanation: 'True. Without it, the object is saved as the text "[object Object]".',
            },
            {
              id: "e",
              text: "Any website can read the values your site saved.",
              explanation:
                "False. Each site has its own storage. Still, never store secrets there, since anyone using the browser can see it.",
            },
          ],
          correct: ["a", "b", "d"],
          multi: true,
        },
        hints: [
          "Think about what type values have in storage, and who can see them.",
          "localStorage keeps strings per website and keeps them across reloads; a missing key reads as `null`. See the section on saving and reading and [localStorage](/reference/local-storage).",
          "Three statements are true: the ones about reloading, about `null` and about `JSON.stringify`.",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "missing-key",
      prompt:
        'Nothing has ever been saved under `"theme"`. What is `localStorage.getItem("theme")`?',
      options: [
        {
          id: "a",
          text: "`null`",
          explanation: "Right. A missing key reads as null.",
        },
        {
          id: "b",
          text: "`undefined`",
          explanation: "No. getItem gives null, so a check for undefined never matches.",
        },
        {
          id: "c",
          text: '`""`',
          explanation: "No. The empty string is a value someone saved; a missing key is null.",
        },
        {
          id: "d",
          text: "It throws an error",
          explanation: "No. Reading a missing key is normal on a first visit.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "object-saved",
      prompt: 'What does `localStorage.setItem("user", { name: "Ada" })` save?',
      options: [
        {
          id: "a",
          text: 'The text `"[object Object]"`',
          explanation:
            "Right. The object is turned into a string the plain way, which loses its data.",
        },
        {
          id: "b",
          text: "The object, ready to read back with getItem",
          explanation: "No. localStorage only stores strings.",
        },
        {
          id: "c",
          text: 'The JSON text `{"name":"Ada"}`',
          explanation: "No. Only `JSON.stringify` makes JSON; setItem does not call it for you.",
        },
        {
          id: "d",
          text: "Nothing; it throws an error",
          explanation:
            "No. It quietly saves the wrong text, which is why the mistake is easy to miss.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "read-array-back",
      prompt:
        'An array was saved with `JSON.stringify` under `"list"`. How do you get the array back?',
      options: [
        {
          id: "a",
          text: '`JSON.parse(localStorage.getItem("list"))`',
          explanation: "Right. getItem gives the JSON text and JSON.parse turns it into an array.",
        },
        {
          id: "b",
          text: '`localStorage.getItem("list")`',
          explanation: "No. That is the JSON text, a string, not the array.",
        },
        {
          id: "c",
          text: '`JSON.stringify(localStorage.getItem("list"))`',
          explanation: "No. stringify goes the other way, from data to text.",
        },
        {
          id: "d",
          text: '`Number(localStorage.getItem("list"))`',
          explanation: "No. Number gives NaN for JSON text.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "restore-when",
      prompt: "When should a page that remembers a list read it from localStorage?",
      options: [
        {
          id: "a",
          text: "When the script starts, using a starting value if nothing is saved",
          explanation: "Right. Restore on load, then save on every change.",
        },
        {
          id: "b",
          text: "Only when the person clicks a Load button",
          explanation: "No. People expect their data to be there as soon as the page opens.",
        },
        {
          id: "c",
          text: "Just before the page closes",
          explanation: "No. That is too late to show anything; reading happens at the start.",
        },
        {
          id: "d",
          text: "Never: the browser restores variables by itself",
          explanation: "No. Variables always start again on reload; only storage persists.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "not-for-storage",
      prompt: "Which of these should you never keep in localStorage?",
      options: [
        {
          id: "a",
          text: "A password",
          explanation: "Right. Anyone using the same browser can read localStorage.",
        },
        {
          id: "b",
          text: "A light or dark theme choice",
          explanation: "No. A small preference like this is a perfect fit.",
        },
        {
          id: "c",
          text: "A list of to-do items",
          explanation: "No. Saved as JSON, a to-do list is a typical use.",
        },
        {
          id: "d",
          text: "A game's best score",
          explanation: "No. That is exactly the kind of thing to remember between visits.",
        },
      ],
      correct: ["a"],
    },
  ],
});
