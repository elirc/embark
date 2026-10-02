import { defineLesson, mdx } from "@/lib/content/define";

/** A small page: the body lines are indented under <body>, and main.js is loaded last. */
const page = (title: string, ...body: string[]) =>
  [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>${title}</title>`,
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
    "",
  ].join("\n");

const party = page("Party", "<h1>Party</h1>", '<ul id="guests">', "  <li>Ana</li>", "</ul>");

const guestPage = page("Guests", "<h1>Guests</h1>", '<ul id="guest-list"></ul>');
const guestStart =
  'const guests = ["Ana", "Ben", "Chen", "Dara"];\n// Add one li to #guest-list for each guest.\n';

const queuePage = page("Queue", '<ol id="queue">', "  <li>Ben</li>", "</ol>");
const queueScript =
  'const queue = document.querySelector("#queue");\nconst ana = document.createElement("li");\nana.textContent = "Ana";\nqueue.prepend(ana);\nconst cara = document.createElement("li");\ncara.textContent = "Cara";\nqueue.append(cara);\nconsole.log(queue.children.length);\n\nqueue.append(ana);\nconsole.log(queue.firstElementChild.textContent);\nconsole.log(queue.lastElementChild.textContent);\nconsole.log(queue.children.length);\n';

const banners = page(
  "Notices",
  '<p id="banner">Closed for cleaning.</p>',
  "<h1>Notices</h1>",
  '<p id="loading">Loading...</p>',
);

const plantSale = page(
  "Plant sale",
  "<h1>Plant sale</h1>",
  "<ul>",
  "  <li>Fern</li>",
  '  <li class="sold">Ivy</li>',
  "  <li>Mint</li>",
  '  <li class="sold">Sage</li>',
  '  <li class="sold">Thyme</li>',
  "</ul>",
);
const plantStart = "// Remove every plant that has been sold.\n";

const inboxPage = page("Messages", "<h1>Messages</h1>", '<div id="inbox"></div>');
const inboxScript = (arg: string) =>
  `const inbox = document.querySelector("#inbox");\nconst note = document.createElement("p");\nnote.textContent = "Your parcel has arrived.";\ninbox.append(${arg});\n`;

const chorePage = page("Chores", "<h1>Chores</h1>", '<p id="loading">Loading chores...</p>');
const choreStart =
  'const chores = ["Sweep", "Dust", "Water the plants"];\n// Build a list of the chores, then put it where #loading is.\n';

export default defineLesson({
  slug: "creating-and-removing",
  track: "the-dom",
  title: "Creating and removing elements",
  summary:
    "Make new elements with createElement, place them with append, prepend, before and after, build a list from an array, and take elements away with remove and replaceWith.",
  minutes: 25,
  access: "pro",
  concepts: ["dom", "create-element", "append", "remove-elements", "rendering-lists", "for-of"],
  glossary: ["create-element", "append"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-making-elements.mdx"),
      example: {
        files: {
          "index.html": party,
          "main.js":
            'const list = document.querySelector("#guests");\n\nconst item = document.createElement("li");\nitem.textContent = "Noor";\nlist.append(item);\n\nconst first = document.createElement("li");\nfirst.textContent = "Host";\nlist.prepend(first);\n\nlist.before("Guest list:");\n\nfor (const guest of ["Ben", "Chen"]) {\n  const next = document.createElement("li");\n  next.textContent = guest;\n  list.append(next);\n}\nconsole.log(list.children.length);\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "add-a-guest",
        type: "order",
        prompt:
          "Put the lines in an order that adds a guest called Noor to the list on the page. One line is not needed.",
        mode: "dom",
        lines: [
          'const list = document.querySelector("#guests");',
          'const item = document.createElement("li");',
          'item.textContent = "Noor";',
          "list.append(item);",
          'list.append("li");',
        ],
        accepted: [
          [0, 1, 2, 3],
          [0, 1, 3, 2],
          [1, 0, 2, 3],
          [1, 0, 3, 2],
          [1, 2, 0, 3],
        ],
        wrongOrder: [1, 2, 3, 0],
        hints: [
          "A variable has to be declared on a line above the first line that uses it.",
          "Create the element, give it text, and attach it with `append`. `list` must exist before `list.append(...)` runs, and a string passed to `append` becomes text, not an element. See the section on making elements and [createElement](/reference/create-element).",
          'const list = ...("#guests");\nconst item = ...("li");\nitem.textContent = ...;\nlist.append(____);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "guest-list",
        type: "code",
        prompt:
          "The guest list on the page is empty. Loop over the `guests` array and, for each guest, create an `li` with their name and append it to `#guest-list`.",
        mode: "dom",
        starter: { "index.html": guestPage, "main.js": guestStart },
        solution: {
          "index.html": guestPage,
          "main.js": `${guestStart}const list = document.querySelector("#guest-list");\nfor (const guest of guests) {\n  const item = document.createElement("li");\n  item.textContent = guest;\n  list.append(item);\n}\n`,
        },
        wrongExample: {
          "index.html": guestPage,
          "main.js": `${guestStart}const list = document.querySelector("#guest-list");\nconst item = document.createElement("li");\nfor (const guest of guests) {\n  item.textContent = guest;\n  list.append(item);\n}\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "#guest-list li",
            count: 4,
            message: "The list should have one `li` for each guest in the array.",
          },
          {
            type: "dom",
            selector: "#guest-list li",
            text: "Ana",
            message: "The first `li` should hold the first guest's name.",
          },
          {
            type: "dom",
            selector: "#guest-list li:last-child",
            text: "Dara",
            message: "The last `li` should hold the last guest's name.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop" },
            message: "Build the items in a loop over `guests`.",
          },
        ],
        hints: [
          "How many times should `createElement` run: once, or once per guest?",
          "Appending the same element again only moves it, so create a new `li` inside the loop on every round. See the section on making elements and [append](/reference/append).",
          'const list = document.querySelector("#guest-list");\nfor (const guest of guests) {\n  const item = document.__________("li");\n  item.textContent = _____;\n  list.______(item);\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "queue-moves",
        type: "predict",
        prompt:
          "Read the script and type the four lines it prints. Watch what happens when `ana`, already on the page, is appended a second time. Then run it to check.",
        mode: "dom",
        starter: { "index.html": queuePage, "main.js": queueScript },
        solution: { "index.html": queuePage, "main.js": queueScript },
        answer: "3\nBen\nAna\n3",
        wrongAnswer: "3\nAna\nAna\n4",
        hints: [
          "Write down the order of the queue after each line that changes it.",
          "`prepend` puts an element first and `append` puts it last. An element that is already in the tree moves instead of being copied. See the section on making elements and [append](/reference/append).",
          "3\n___\nAna\n_",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-removing-and-replacing.mdx"),
      example: {
        files: {
          "index.html": banners,
          "main.js":
            'document.querySelector("#banner").remove();\n\nconst list = document.createElement("ul");\nfor (const notice of ["Bins on Tuesday", "Fair on Saturday"]) {\n  const item = document.createElement("li");\n  item.textContent = notice;\n  list.append(item);\n}\ndocument.querySelector("#loading").replaceWith(list);\nconsole.log(document.querySelector("#loading"));\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sold-plants",
        type: "code",
        prompt:
          "The plant sale list still shows plants that have been sold. Remove every item with the class `sold` from the page, and leave the others where they are.",
        mode: "dom",
        starter: { "index.html": plantSale, "main.js": plantStart },
        solution: {
          "index.html": plantSale,
          "main.js": `${plantStart}for (const plant of document.querySelectorAll(".sold")) {\n  plant.remove();\n}\n`,
        },
        wrongExample: {
          "index.html": plantSale,
          "main.js": `${plantStart}document.querySelector(".sold").remove();\n`,
        },
        checks: [
          {
            type: "dom",
            selector: ".sold",
            exists: false,
            message: "No plant with the class `sold` should be left on the page.",
          },
          {
            type: "dom",
            selector: "li",
            count: 2,
            message: "The plants that are not sold should stay on the page.",
          },
        ],
        hints: [
          "`querySelector` finds one element. You need every sold plant.",
          "Select them all with `querySelectorAll` and call `remove()` on each one inside a loop. See the section on removing and replacing and [NodeList](/reference/node-list).",
          'for (const plant of document.________________(".sold")) {\n  plant.______();\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parcel-note",
        type: "fix",
        prompt:
          "This script should add a paragraph with the message to the inbox. Instead, the page shows the word `note`. Find the bug and fix it, changing as little as you can.",
        mode: "dom",
        starter: { "index.html": inboxPage, "main.js": inboxScript('"note"') },
        solution: { "index.html": inboxPage, "main.js": inboxScript("note") },
        checks: [
          {
            type: "dom",
            selector: "#inbox p",
            text: "Your parcel has arrived.",
            message: "The inbox should hold a paragraph with the message.",
          },
          {
            type: "dom",
            selector: "#inbox",
            text: "Your parcel has arrived.",
            message: "The inbox should show only the message, with no extra text.",
          },
        ],
        hints: [
          "Look at what is passed to `append`. Is it the variable or a piece of text?",
          "`append` accepts elements and strings. A string in quotes becomes text on the page; the variable name without quotes is the element. See the section on making elements and [append](/reference/append).",
          "inbox.append(____);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "chores-ready",
        type: "code",
        prompt:
          "Build a new `ul` with one `li` for each chore. Then use `replaceWith` to put the list where the `#loading` paragraph is, so the paragraph is gone and the list takes its place.",
        mode: "dom",
        starter: { "index.html": chorePage, "main.js": choreStart },
        solution: {
          "index.html": chorePage,
          "main.js": `${choreStart}const list = document.createElement("ul");\nfor (const chore of chores) {\n  const item = document.createElement("li");\n  item.textContent = chore;\n  list.append(item);\n}\ndocument.querySelector("#loading").replaceWith(list);\n`,
        },
        wrongExample: {
          "index.html": chorePage,
          "main.js": `${choreStart}const list = document.createElement("ul");\nfor (const chore of chores) {\n  const item = document.createElement("li");\n  item.textContent = chore;\n  list.append(item);\n}\ndocument.querySelector("#loading").append(list);\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "ul li",
            count: 3,
            message: "The page should show a list with one item for each chore.",
          },
          {
            type: "dom",
            selector: "ul li:last-child",
            text: "Water the plants",
            message: "The items should follow the order of the `chores` array.",
          },
          {
            type: "dom",
            selector: "#loading",
            exists: false,
            message: "The loading paragraph should be gone, replaced by the list.",
          },
        ],
        hints: [
          "Build the whole `ul` first, then swap it in with one call.",
          "`replaceWith(newElement)` takes the element out and puts the new one in its place. `append` would put the list inside the paragraph instead. See the section on removing and replacing and [createElement](/reference/create-element).",
          'const list = document.createElement("__");\nfor (const chore of chores) {\n  const item = document.createElement("__");\n  item.textContent = chore;\n  list.append(item);\n}\ndocument.querySelector("#loading").___________(list);',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "created-not-shown",
      prompt: 'Right after `const tip = document.createElement("p");`, where is `tip`?',
      options: [
        {
          id: "a",
          text: "Only in the variable; it is not on the page until you attach it",
          explanation:
            "Right. A new element shows only after `append`, `prepend`, `before` or `after`.",
        },
        {
          id: "b",
          text: "At the end of the body",
          explanation: "No. `createElement` never attaches the element anywhere by itself.",
        },
        {
          id: "c",
          text: "At the top of the page",
          explanation: "No. It is not in the tree at all yet.",
        },
        {
          id: "d",
          text: "In `index.html`",
          explanation: "No. Scripts never change the HTML file, only the page in the browser.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prepend-place",
      prompt: "Where does `list.prepend(item)` put `item`?",
      options: [
        {
          id: "a",
          text: "Inside `list`, before its first child",
          explanation:
            "Right. `prepend` adds at the start inside; `append` adds at the end inside.",
        },
        {
          id: "b",
          text: "Just before `list`, as its sibling",
          explanation: "No. That is what `list.before(item)` does.",
        },
        {
          id: "c",
          text: "Inside `list`, after its last child",
          explanation: "No. That is `append`.",
        },
        {
          id: "d",
          text: "In place of `list`",
          explanation: "No. That is `replaceWith`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "append-twice",
      prompt: "You append the same `li` element to a list twice. How many copies are on the page?",
      options: [
        {
          id: "a",
          text: "One: the second `append` moves it to the end",
          explanation:
            "Right. An element can only be in one place, so appending it again moves it.",
        },
        {
          id: "b",
          text: "Two",
          explanation: "No. Nothing is copied. Create a new element for each item you want.",
        },
        {
          id: "c",
          text: "None: the second `append` removes it",
          explanation: "No. It stays on the page, at its new position.",
        },
        {
          id: "d",
          text: "The program stops with an error",
          explanation: "No. Moving an element by appending it is allowed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "append-string",
      prompt: 'What does `list.append("li")` add to the list?',
      options: [
        {
          id: "a",
          text: "The text li",
          explanation: "Right. A string passed to `append` becomes text, not an element.",
        },
        {
          id: "b",
          text: "A new empty `li` element",
          explanation: 'No. To make an element, call `document.createElement("li")` first.',
        },
        {
          id: "c",
          text: "Nothing, because strings are not allowed",
          explanation: "No. `append` accepts strings and adds them as text.",
        },
        {
          id: "d",
          text: "A copy of the last `li` in the list",
          explanation: "No. `append` never copies elements.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "empty-a-list",
      prompt: "How do you remove every item from a list but keep the empty list on the page?",
      options: [
        {
          id: "a",
          text: '`list.textContent = "";`',
          explanation:
            "Right. Setting `textContent` replaces everything inside, and the list itself stays.",
        },
        {
          id: "b",
          text: "`list.remove();`",
          explanation: "No. That removes the list itself, together with its items.",
        },
        {
          id: "c",
          text: "`list.children = [];`",
          explanation: "No. `children` can only be read; assigning to it changes nothing.",
        },
        {
          id: "d",
          text: '`list.replaceWith("");`',
          explanation: "No. That replaces the whole list with empty text, so the list is gone.",
        },
      ],
      correct: ["a"],
    },
  ],
});
