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

const notice = page(
  "Harbour notice",
  [],
  "<h1>Harbour notice</h1>",
  '<p id="note">Open today.</p>',
  '<p><a id="map-link" href="map.html" data-unit-price="2">Harbour map</a></p>',
);

const ferry = page(
  "Ferry times",
  [],
  "<h1>Ferry times</h1>",
  '<p><a id="timetable" data-file="ferry-summer.html">Summer timetable</a></p>',
);
const ferryStart = "// Give the link its href and title.\n";

const greeting = page("Greeting", [], '<p id="safe"></p>', '<p id="unsafe"></p>');

const buyButton = page(
  "Fruit stall",
  [],
  '<button id="buy" class="big" data-price="4" data-item-name="Pear">Buy</button>',
);
const buyScript =
  'const button = document.querySelector("#buy");\nconsole.log(button.dataset.price + 1);\nconsole.log(Number(button.dataset.price) + 1);\nconsole.log(button.dataset.itemName);\nconsole.log(button.getAttribute("class"));\nconsole.log(button.getAttribute("title"));\n';

const banner = page(
  "Banner",
  [
    ".card { border: 2px solid #9aa5b1; padding: 8px; }",
    ".chosen { border-color: #2f6fde; background: #e8f0fe; }",
  ],
  '<div id="plan" class="card">Weekly plan</div>',
  '<div id="bar">Saved 60%</div>',
);

const returns = page(
  "Returns",
  [".late { color: crimson; font-weight: bold; }"],
  "<h1>Returns</h1>",
  "<ul>",
  '  <li data-days-left="3">Atlas of Rivers</li>',
  '  <li data-days-left="-2">Birds of the Coast</li>',
  '  <li data-days-left="0">Clockwork Basics</li>',
  '  <li data-days-left="-5">Desert Songs</li>',
  '  <li data-days-left="7">Every Small Thing</li>',
  "</ul>",
);
const returnsStart = "// Add the class late to every book with fewer than 0 days left.\n";
const returnsScript = (key: string) =>
  `${returnsStart}const books = document.querySelectorAll("li");\nfor (const book of books) {\n  if (Number(book.dataset.${key}) < 0) {\n    book.classList.add("late");\n  }\n}\n`;

const plans = page(
  "Plans",
  [
    ".card { border: 2px solid #9aa5b1; padding: 8px; margin: 8px 0; border-radius: 6px; }",
    ".selected { border-color: #2f6fde; background: #e8f0fe; }",
  ],
  "<h1>Choose a plan</h1>",
  '<div id="weekly" class="card">Weekly: 6 coins</div>',
  '<div id="monthly" class="card">Monthly: 20 coins</div>',
);
const plansScript = (line: string) =>
  `// Mark the weekly plan as selected.\nconst weekly = document.querySelector("#weekly");\n${line}\n`;

const swatches = page(
  "Paint swatches",
  ["li { padding: 8px; margin: 4px 0; color: white; list-style: none; }"],
  "<h1>Paint swatches</h1>",
  "<ul>",
  '  <li id="sea" data-colour="teal">Sea</li>',
  '  <li id="sand" data-colour="goldenrod">Sand</li>',
  '  <li id="rose" data-colour="crimson">Rose</li>',
  "</ul>",
);
const swatchesStart = "// Colour every swatch from its data-colour attribute.\n";

export default defineLesson({
  slug: "text-attributes-classes",
  track: "the-dom",
  title: "Text, attributes, classes",
  summary:
    "Choose between textContent and innerHTML, read and change attributes and data- attributes, and change how elements look with classList and the style property.",
  minutes: 30,
  access: "pro",
  concepts: [
    "dom",
    "text-content",
    "inner-html",
    "attributes",
    "dataset",
    "class-list",
    "inline-styles",
  ],
  glossary: ["inner-html", "dataset", "class-list", "inline-style"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-text-and-attributes.mdx"),
      example: {
        files: {
          "index.html": notice,
          "main.js":
            'const note = document.querySelector("#note");\nnote.innerHTML = "<b>Closed</b> today";\nconsole.log(note.textContent);\n\nconst link = document.querySelector("#map-link");\nconsole.log(link.getAttribute("href"));\nlink.setAttribute("href", "harbour.html");\nconsole.log(link.getAttribute("href"));\nconsole.log(link.getAttribute("target"));\nconsole.log(link.dataset.unitPrice, Number(link.dataset.unitPrice) * 3);\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ferry-link",
        type: "code",
        prompt:
          "The timetable link has no `href` yet. Read the file name from its `data-file` attribute through `dataset`, and use `setAttribute` to make it the link's `href`. Then give the link a `title` attribute of `Opens the summer timetable`.",
        mode: "dom",
        starter: { "index.html": ferry, "main.js": ferryStart },
        solution: {
          "index.html": ferry,
          "main.js": `${ferryStart}const link = document.querySelector("#timetable");\nlink.setAttribute("href", link.dataset.file);\nlink.setAttribute("title", "Opens the summer timetable");\n`,
        },
        wrongExample: {
          "index.html": ferry,
          "main.js": `${ferryStart}const link = document.querySelector("#timetable");\nlink.setAttribute("href", link.getAttribute("file"));\nlink.setAttribute("title", "Opens the summer timetable");\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "#timetable",
            attribute: { name: "href" },
            message: "The link should have an `href` attribute.",
          },
          {
            type: "dom",
            selector: "#timetable",
            attribute: { name: "href", value: "ferry-summer.html" },
            message:
              "The link's `href` should be the file name stored in its `data-file` attribute.",
          },
          {
            type: "dom",
            selector: "#timetable",
            attribute: { name: "title", value: "Opens the summer timetable" },
            message: "The link should have the `title` attribute from the task, word for word.",
          },
        ],
        hints: [
          "Two steps: read the file name, then set the attribute. Which property reads `data-` attributes?",
          '`data-file` is read as `dataset.file`. `getAttribute("file")` looks for an attribute called `file`, which the link does not have, so it gives `null`. See the section on text and attributes and [dataset](/reference/dataset).',
          'link.setAttribute("____", link.dataset.____);\nlink.setAttribute("_____", "Opens the summer timetable");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "safe-greeting",
        type: "choice",
        prompt:
          "Run the example to see what `textContent` and `innerHTML` each do with tags in a string. Then answer the question.",
        question: {
          id: "safe-greeting",
          prompt:
            "`name` holds whatever a visitor typed into a box. Which line shows it on the page safely?",
          options: [
            {
              id: "a",
              text: "`` greeting.textContent = `Hello, ${name}!`; ``",
              explanation:
                "Right. `textContent` always shows the text as plain characters, so tags in it can never become elements.",
            },
            {
              id: "b",
              text: "`` greeting.innerHTML = `Hello, ${name}!`; ``",
              explanation:
                "No. `innerHTML` builds elements from any tags in the visitor's text, including tags that run code.",
            },
            {
              id: "c",
              text: '`greeting.innerHTML = "Hello, " + name.trim() + "!";`',
              explanation:
                "No. `trim` only removes spaces at the ends. The tags are still there, and `innerHTML` still builds them.",
            },
            {
              id: "d",
              text: '`greeting.setAttribute("text", name);`',
              explanation:
                "No. That adds an attribute called `text` to the element. Nothing new is shown on the page.",
            },
          ],
          correct: ["a"],
        },
        example: {
          files: {
            "index.html": greeting,
            "main.js":
              'const typed = "<i>Ana</i>";\ndocument.querySelector("#safe").textContent = `Hello, ${typed}!`;\ndocument.querySelector("#unsafe").innerHTML = `Hello, ${typed}!`;\n',
          },
          mode: "dom",
        },
        hints: [
          "Which property turns a string into elements, and which never does?",
          "`innerHTML` reads the string as HTML; `textContent` keeps it as plain text. See the section on text and attributes and [innerHTML](/reference/inner-html).",
          "Pick the line that uses t__________.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "buy-button",
        type: "predict",
        prompt:
          "Read the button in `index.html` and the script, then type the five lines the script prints. Remember what type attribute values are. Then run it to check.",
        mode: "dom",
        starter: { "index.html": buyButton, "main.js": buyScript },
        solution: { "index.html": buyButton, "main.js": buyScript },
        answer: "41\n5\nPear\nbig\nnull",
        wrongAnswer: "5\n5\nPear\nbig\nnull",
        hints: [
          "What type is `dataset.price`: a number or a string? What does `+` do with a string?",
          "Every attribute value is a string, so `+ 1` joins text until `Number(...)` converts it. `data-item-name` is read as `itemName`, and a missing attribute gives `null`. See the section on text and attributes and [dataset](/reference/dataset).",
          "__\n5\nPear\n___\n____",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-classes-and-style.mdx"),
      example: {
        files: {
          "index.html": banner,
          "main.js":
            'const plan = document.querySelector("#plan");\nplan.classList.add("chosen");\nconsole.log(plan.className);\nconsole.log(plan.classList.contains("chosen"));\nplan.classList.toggle("chosen");\nconsole.log(plan.classList.contains("chosen"));\nplan.classList.toggle("chosen");\n\nconst bar = document.querySelector("#bar");\nconst percent = 60;\nbar.style.width = `${percent}%`;\nbar.style.backgroundColor = "gold";\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "late-returns",
        type: "code",
        prompt:
          "Add the class `late` to every book whose `data-days-left` is below 0. Read the value through `dataset`, and turn it into a number before you compare it. Books with 0 or more days left must not get the class.",
        mode: "dom",
        starter: { "index.html": returns, "main.js": returnsStart },
        solution: { "index.html": returns, "main.js": returnsScript("daysLeft") },
        wrongExample: { "index.html": returns, "main.js": returnsScript("daysleft") },
        checks: [
          {
            type: "dom",
            selector: "li.late",
            count: 2,
            message: "Exactly the books with fewer than 0 days left should have the class `late`.",
          },
          {
            type: "dom",
            selector: "li:nth-child(2)",
            class: "late",
            message: "A book with -2 days left should have the class `late`.",
          },
          {
            type: "dom",
            selector: "li:nth-child(3).late",
            exists: false,
            message: "A book with 0 days left is not late yet, so it should not have the class.",
          },
        ],
        hints: [
          "Loop over every `li`, read its days left, and decide with an `if`.",
          '`data-days-left` is read as `dataset.daysLeft` (camel case), and `Number(...)` turns the string into a number. `classList.add("late")` adds the class. See the section on classes and style and [classList](/reference/class-list).',
          'for (const book of document.querySelectorAll("li")) {\n  if (Number(book.dataset.________) < 0) {\n    book.classList.___("late");\n  }\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "keep-the-card",
        type: "fix",
        prompt:
          "This script should mark the weekly plan as selected. The plan does turn blue, but it loses its border and padding, because it loses the class `card`. Fix the script so the plan keeps `card` and also gets `selected`.",
        mode: "dom",
        starter: { "index.html": plans, "main.js": plansScript('weekly.className = "selected";') },
        solution: {
          "index.html": plans,
          "main.js": plansScript('weekly.classList.add("selected");'),
        },
        checks: [
          {
            type: "dom",
            selector: "#weekly",
            class: "selected",
            message: "The weekly plan should have the class `selected`.",
          },
          {
            type: "dom",
            selector: "#weekly",
            class: "card",
            message: "The weekly plan should keep its class `card` as well.",
          },
          {
            type: "dom",
            selector: "#monthly.selected",
            exists: false,
            message: "Only the weekly plan should be selected.",
          },
        ],
        hints: [
          "Which property replaces the whole `class` attribute, and which changes one class?",
          "`className = ...` overwrites every class. `classList.add(...)` adds one and leaves the rest. See the section on classes and style and [classList](/reference/class-list).",
          'weekly.classList.___("selected");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "paint-swatches",
        type: "code",
        prompt:
          "Give every swatch a background colour from its own `data-colour` attribute, using the `style` property. The first swatch should turn teal and the last crimson.",
        mode: "dom",
        starter: { "index.html": swatches, "main.js": swatchesStart },
        solution: {
          "index.html": swatches,
          "main.js": `${swatchesStart}for (const swatch of document.querySelectorAll("li")) {\n  swatch.style.backgroundColor = swatch.dataset.colour;\n}\n`,
        },
        wrongExample: {
          "index.html": swatches,
          "main.js": `${swatchesStart}for (const swatch of document.querySelectorAll("li")) {\n  swatch.style.backgroundColor = swatch.dataset.color;\n}\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "#sea",
            style: { property: "background-color", value: "teal" },
            message:
              "The first swatch should have the background colour named in its `data-colour`.",
          },
          {
            type: "dom",
            selector: "#rose",
            style: { property: "background-color", value: "crimson" },
            message: "Every swatch should be coloured, down to the last one.",
          },
        ],
        hints: [
          "Loop over the swatches. For each one, read its colour and set a style.",
          "`style.backgroundColor` sets the CSS `background-color` of one element, and `dataset.colour` reads `data-colour`, spelled exactly as in the HTML. See the section on classes and style and [inline style](/reference/inline-style).",
          'for (const swatch of document.querySelectorAll("li")) {\n  swatch.style.________________ = swatch.dataset.______;\n}',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "text-shows-tags",
      prompt: 'What does the page show after `note.textContent = "<i>hi</i>";`?',
      options: [
        {
          id: "a",
          text: "The characters `<i>hi</i>`, tags included",
          explanation: "Right. `textContent` never builds elements, so the tags are shown as text.",
        },
        {
          id: "b",
          text: "The word hi in italics",
          explanation: "No. That is what `innerHTML` would do.",
        },
        {
          id: "c",
          text: "Nothing, because tags are not allowed",
          explanation: "No. Any string is allowed. It is simply shown as it is.",
        },
        {
          id: "d",
          text: "The word hi, without the tags",
          explanation: "No. `textContent` keeps every character of the string you give it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "dataset-name",
      prompt: 'How do you read `data-unit-price="3"` from an element `item`?',
      options: [
        {
          id: "a",
          text: "`item.dataset.unitPrice`",
          explanation: "Right. Drop `data-` and turn the dashed name into camel case.",
        },
        {
          id: "b",
          text: "`item.dataset.unit-price`",
          explanation: "No. JavaScript reads the dash as a minus sign.",
        },
        {
          id: "c",
          text: "`item.unitPrice`",
          explanation:
            "No. `data-` attributes are only reachable through `dataset` or `getAttribute`.",
        },
        {
          id: "d",
          text: "`item.dataset.dataUnitPrice`",
          explanation: "No. The `data-` part is left out of the `dataset` name.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "toggle-adds",
      prompt: 'An element has no class `open`. What does `element.classList.toggle("open")` do?',
      options: [
        {
          id: "a",
          text: "Adds the class `open`",
          explanation: "Right. `toggle` adds a missing class and removes one that is there.",
        },
        {
          id: "b",
          text: "Nothing, because the class is not there to remove",
          explanation: "No. That is what `remove` would do. `toggle` adds it.",
        },
        {
          id: "c",
          text: "Removes every other class",
          explanation: "No. `classList` methods only touch the class you name.",
        },
        {
          id: "d",
          text: "Stops with an error",
          explanation: "No. Toggling a missing class is the normal way to switch it on.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "class-name-overwrites",
      prompt:
        'A card has `class="card big"`. Which classes does it have after `card.className = "selected";`?',
      options: [
        {
          id: "a",
          text: "Only `selected`",
          explanation: "Right. `className` replaces the whole class attribute.",
        },
        {
          id: "b",
          text: "`card`, `big` and `selected`",
          explanation: 'No. That is what `classList.add("selected")` would give.',
        },
        {
          id: "c",
          text: "`card` and `selected`",
          explanation: "No. Every old class is thrown away, not just some of them.",
        },
        {
          id: "d",
          text: "`card` and `big`",
          explanation: "No. The assignment does take effect; it just replaces everything.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "class-or-style",
      prompt:
        "A list item should look different while it is selected. What is usually the best way?",
      options: [
        {
          id: "a",
          text: "Add and remove a class whose look is written in the CSS",
          explanation:
            "Right. The look stays in one place, and turning it off is a single `remove` or `toggle`.",
        },
        {
          id: "b",
          text: "Set several `style` properties, and set each one back later",
          explanation:
            "No. It works, but every property must be undone by hand. Keep inline styles for values your code works out.",
        },
        {
          id: "c",
          text: "Rebuild the item with `innerHTML`",
          explanation:
            "No. That throws away the element and builds a new one just to change its look.",
        },
        {
          id: "d",
          text: "Change its `textContent`",
          explanation: "No. That changes the words, not how they look.",
        },
      ],
      correct: ["a"],
    },
  ],
});
