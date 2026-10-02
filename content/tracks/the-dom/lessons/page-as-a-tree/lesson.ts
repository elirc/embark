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

const cafe = page(
  "Harbour café",
  "<h1>Harbour café</h1>",
  "<p>Open every day from 8.</p>",
  "<ul>",
  "  <li>Tea</li>",
  "  <li>Toast</li>",
  "  <li>Soup</li>",
  "</ul>",
);

const bikeRepair = page(
  "Bike repair",
  "<h1>Bike repair</h1>",
  "<p>Bring your bike before noon.</p>",
  "<ol>",
  "  <li>Pump the tyres</li>",
  "  <li>Oil the chain</li>",
  "  <li>Check the brakes</li>",
  "  <li>Tighten the bolts</li>",
  "</ol>",
);
const bikeScript =
  "const steps = document.body.children[2];\nconsole.log(steps.children.length);\nconsole.log(steps.firstElementChild.textContent);\nconsole.log(steps.children[2].textContent);\nconsole.log(steps.previousElementSibling.tagName);\n";

const route = page(
  "Route 12",
  "<h1>Route 12</h1>",
  "<p>A bus every 15 minutes.</p>",
  "<ol>",
  "  <li>Station Square</li>",
  "  <li>Old Mill</li>",
  "  <li>Library</li>",
  "  <li>Hill Road</li>",
  "  <li>Harbour Gate</li>",
  "</ol>",
);
const routeStart =
  "// The route is the third element in the body.\n// Print how many stops it has, then the text of the last stop.\n";

const garden = page(
  "Untitled",
  "<h1>Riverside garden</h1>",
  "<p>Beds 1 to 12 are ready for planting.</p>",
);
const gardenStart = "// Set the tab title to the heading's text.\n";

const chores = page(
  "Chores",
  "<h1>Chores</h1>",
  "<ul>",
  "  <li>Sweep</li>",
  "  <li>Dust</li>",
  "  <li>Mop</li>",
  "</ul>",
  "<p>Last task: ?</p>",
);
const choresScript = (lastIndex: string) =>
  `const tasks = document.body.children[1];\nconst last = tasks.children[${lastIndex}];\nconst note = document.body.children[2];\nnote.textContent = \`Last task: \${last.textContent}\`;\n`;

const jobs = page(
  "Jobs",
  "<h1>Jobs</h1>",
  "<ul>",
  "  <li>Water the plants</li>",
  "  <li>Feed the cat</li>",
  "  <li>Post the letter</li>",
  "</ul>",
);
const jobsScript = (down: string, first: string, before: string) =>
  `const jobs = document.body.${down}[1];\nconst firstJob = jobs.${first};\nconst heading = jobs.${before};\nheading.textContent = \`Next: \${firstJob.textContent}\`;\n`;

export default defineLesson({
  slug: "page-as-a-tree",
  track: "the-dom",
  title: "The page as a tree",
  summary:
    "See how the browser turns HTML into a tree of element objects, walk that tree from document with children, parents and siblings, and change what the page shows with textContent.",
  minutes: 25,
  access: "pro",
  concepts: ["dom", "html", "dom-tree", "dom-navigation", "text-content"],
  glossary: ["html", "html-element", "attribute", "dom", "dom-node", "document", "text-content"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-html-becomes-a-tree.mdx"),
      example: {
        files: {
          "index.html": cafe,
          "main.js":
            "// document leads into the tree the browser built from index.html.\nconsole.log(document.title);\nconsole.log(document.body.tagName);\nconsole.log(document.body.parentElement.tagName);\n",
        },
        mode: "dom",
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-walking-the-tree.mdx"),
      example: {
        files: {
          "index.html": cafe,
          "main.js":
            "const list = document.body.children[2];\nconsole.log(list.tagName);\nconsole.log(list.children.length);\nconsole.log(list.firstElementChild.textContent);\nconsole.log(list.lastElementChild.textContent);\nconsole.log(list.parentElement.tagName);\nconsole.log(list.previousElementSibling.textContent);\nconsole.log(list.children.length, list.childNodes.length);\n",
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bike-steps",
        type: "predict",
        prompt:
          "Read the page in `index.html` and the script in `main.js`, then type the four lines the script prints. Count children from 0. Then run it to check.",
        mode: "dom",
        starter: { "index.html": bikeRepair, "main.js": bikeScript },
        solution: { "index.html": bikeRepair, "main.js": bikeScript },
        answer: "4\nPump the tyres\nCheck the brakes\nP",
        wrongAnswer: "4\nPump the tyres\nOil the chain\nP",
        hints: [
          "Find the element at `document.body.children[2]` first. Which tag is third in the body?",
          "`children[i]` counts from 0, `firstElementChild` is the first child, and `previousElementSibling` is the element just before, with the same parent. `tagName` is in capitals. See the section on walking the tree and [HTML element](/reference/html-element).",
          "4\nPump the tyres\nCheck the ______\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "read-the-route",
        type: "code",
        prompt:
          "The page lists the stops on a bus route. In `main.js`, reach the list from `document.body` and print two lines: how many stops the route has, then the text of the last stop. Read both from the tree, so they would stay right if the list changed.",
        mode: "dom",
        starter: { "index.html": route, "main.js": routeStart },
        solution: {
          "index.html": route,
          "main.js": `${routeStart}const stops = document.body.children[2];\nconsole.log(stops.children.length);\nconsole.log(stops.lastElementChild.textContent);\n`,
        },
        wrongExample: {
          "index.html": route,
          "main.js": `${routeStart}const stops = document.body.children[1];\nconsole.log(stops.children.length);\nconsole.log(stops.lastElementChild.textContent);\n`,
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "5\nHarbour Gate",
            message:
              "The console should show the number of stops on one line and the name of the last stop on the next.",
          },
        ],
        hints: [
          "Which index does the `ol` have among the body's children? The `h1` is index 0.",
          "`children.length` counts an element's children, and `lastElementChild` is its last one. Read the stop's words with `textContent`. See the section on walking the tree and [textContent](/reference/text-content).",
          "const stops = document.body.children[_];\nconsole.log(stops.children.______);\nconsole.log(stops.________________.textContent);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-changing-the-tree.mdx"),
      example: {
        files: {
          "index.html": cafe,
          "main.js":
            'const heading = document.body.children[0];\nheading.textContent = "Harbour café: open now";\ndocument.title = "Open now";\n\nconst menu = document.body.children[2];\nmenu.lastElementChild.textContent = "Soup of the day";\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "name-the-tab",
        type: "code",
        prompt:
          "The browser tab says `Untitled`. Set `document.title` to the text of the page's heading. Read the text from the tree, so the tab and the heading always agree.",
        mode: "dom",
        starter: { "index.html": garden, "main.js": gardenStart },
        solution: {
          "index.html": garden,
          "main.js": `${gardenStart}const heading = document.body.firstElementChild;\ndocument.title = heading.textContent;\n`,
        },
        wrongExample: {
          "index.html": garden,
          "main.js": `${gardenStart}const heading = document.body.firstElementChild;\ndocument.title = heading;\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "title",
            text: "Riverside garden",
            message: "The tab title should be the same words as the heading on the page.",
          },
        ],
        hints: [
          "The heading is the body's first element. You need its words, not the element itself.",
          "`document.title` sets the tab text. An element's words are in its `textContent`; assigning the element object itself gives text like `[object HTMLHeadingElement]`. See the section on changing the tree and [document](/reference/document).",
          "const heading = document.body.________________;\ndocument.title = heading.___________;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "last-task",
        type: "fix",
        prompt:
          "This script should write the last chore into the paragraph under the list, as `Last task: Mop`. Instead it stops with a `TypeError`. Find the bug and fix it, changing as little as you can.",
        mode: "dom",
        starter: { "index.html": chores, "main.js": choresScript("tasks.children.length") },
        solution: { "index.html": chores, "main.js": choresScript("tasks.children.length - 1") },
        checks: [
          {
            type: "dom",
            selector: "p",
            text: "Last task: Mop",
            message: "The paragraph under the list should name the last chore.",
          },
        ],
        hints: [
          "The list has 3 children. Which indexes do they have?",
          "Indexes count from 0, so the last child is at `length - 1`. One past the end gives `undefined`, and reading `textContent` of `undefined` is the `TypeError`. See the section on walking the tree and [DOM node](/reference/dom-node).",
          "const last = tasks.children[tasks.children.length _ _];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "next-job",
        type: "blanks",
        prompt:
          "Fill in the blanks so the heading shows the first job on the list: `Next: Water the plants`. Go down from the body to the list, down from the list to its first item, and sideways from the list to the heading just before it.",
        mode: "dom",
        starter: {
          "index.html": jobs,
          "main.js": jobsScript("{{down}}", "{{first}}", "{{before}}"),
        },
        solution: {
          "index.html": jobs,
          "main.js": jobsScript("children", "firstElementChild", "previousElementSibling"),
        },
        blanks: [
          { id: "down", answer: "children" },
          { id: "first", answer: "firstElementChild", accept: ["children[0]"] },
          { id: "before", answer: "previousElementSibling" },
        ],
        wrongExample: {
          "index.html": jobs,
          "main.js": jobsScript("children", "lastElementChild", "previousElementSibling"),
        },
        checks: [
          {
            type: "dom",
            selector: "h1",
            text: "Next: Water the plants",
            message: "The heading should name the first job on the list after `Next: `.",
          },
        ],
        hints: [
          "You need three properties: one that lists children, one for the first child, and one for the element just before.",
          "`children` lists an element's children, `firstElementChild` is the first one, and `previousElementSibling` is the element before it with the same parent. See the section on walking the tree and [DOM](/reference/dom).",
          "document.body.c_______[1]\njobs.f________________\njobs.p_____________________",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-is-the-dom",
      prompt: "What is the DOM?",
      options: [
        {
          id: "a",
          text: "The tree of objects the browser builds from a page's HTML",
          explanation:
            "Right. Each element becomes an object in the tree, and your script reads and changes the page through it.",
        },
        {
          id: "b",
          text: "The HTML file itself",
          explanation:
            "No. The file is the starting point. The DOM is built from it in memory, and changing the DOM does not change the file.",
        },
        {
          id: "c",
          text: "A list of every CSS style on the page",
          explanation:
            "No. Styles are a separate matter. The DOM holds the elements and their text.",
        },
        {
          id: "d",
          text: "The browser's console",
          explanation: "No. The console shows what your script prints. The DOM is the page itself.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "parent-of-li",
      prompt: "In `<ul><li>Tea</li><li>Toast</li></ul>`, what is the parent of the first `li`?",
      options: [
        {
          id: "a",
          text: "The `ul` element",
          explanation: "Right. The `li` sits directly inside the `ul`, so the `ul` is its parent.",
        },
        {
          id: "b",
          text: "The second `li`",
          explanation:
            "No. The two `li` elements share a parent, which makes them siblings, not parent and child.",
        },
        {
          id: "c",
          text: "The text `Tea`",
          explanation: "No. `Tea` is a text node inside the `li`, so it is a child, not a parent.",
        },
        {
          id: "d",
          text: "`document`",
          explanation:
            "No. `document` is at the top of the whole tree, several levels above. The parent is the element directly around the `li`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "last-of-four",
      prompt: "A list has 4 items. Which expression gives the last one?",
      options: [
        {
          id: "a",
          text: "`list.children[3]`",
          explanation: "Right. Indexes run 0, 1, 2, 3, so the fourth item is at index 3.",
        },
        {
          id: "b",
          text: "`list.children[4]`",
          explanation: "No. Index 4 is one past the end, so it gives `undefined`.",
        },
        {
          id: "c",
          text: "`list.children.length`",
          explanation: "No. That is the number 4, not an element.",
        },
        {
          id: "d",
          text: "`list.firstElementChild`",
          explanation: "No. That is the first item. `lastElementChild` would give the last.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tag-name-case",
      prompt: "What is the `tagName` of a `<p>` element in an HTML page?",
      options: [
        {
          id: "a",
          text: '`"P"`',
          explanation: "Right. For HTML pages, `tagName` is always in capitals.",
        },
        {
          id: "b",
          text: '`"p"`',
          explanation: "No. That is how you write the tag, but `tagName` reports it in capitals.",
        },
        {
          id: "c",
          text: '`"<p>"`',
          explanation: "No. `tagName` is just the name, without angle brackets.",
        },
        {
          id: "d",
          text: '`"paragraph"`',
          explanation: "No. `tagName` gives the tag's own short name, not a description.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "file-unchanged",
      prompt:
        'Your script sets `heading.textContent = "Hi"`. What happens to the heading in `index.html`?',
      options: [
        {
          id: "a",
          text: "Nothing: the script changes the page in the browser, not the file",
          explanation:
            "Right. The script changes the DOM. Run it again and the browser starts from the file, then the script changes the new tree.",
        },
        {
          id: "b",
          text: "The file is saved with the new text",
          explanation: "No. Scripts in the page cannot rewrite the HTML file.",
        },
        {
          id: "c",
          text: "The heading is deleted from the file",
          explanation:
            "No. Neither the file nor the heading element is removed; only its text changes on the page.",
        },
        {
          id: "d",
          text: "The change only shows in the console",
          explanation: "No. The page on screen shows the new text at once.",
        },
      ],
      correct: ["a"],
    },
  ],
});
