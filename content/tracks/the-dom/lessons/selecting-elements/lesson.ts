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

const stall = page(
  "Market stall",
  "<h1>Market stall</h1>",
  "<ul>",
  '  <li>Plums: <span class="price">3</span></li>',
  '  <li>Honey: <span class="price">6</span></li>',
  "</ul>",
  '<p id="total">Total: ?</p>',
);

const garden = page(
  "Allotment",
  "<h1>Allotment</h1>",
  '<ul id="fruit">',
  "  <li>Pear</li>",
  "  <li>Plum</li>",
  "</ul>",
  '<ul id="veg">',
  "  <li>Leek</li>",
  "  <li>Kale</li>",
  "  <li>Bean</li>",
  "</ul>",
);

const libraryCard = page(
  "Library card",
  "<h1>Library card</h1>",
  '<p>Book: <span id="book">Moss and Stone</span></p>',
  '<p>Due: <span id="due">Tuesday</span></p>',
);
const libraryStart = "// Change the due day to Friday.\n";

const snacks = page(
  "Snack bar",
  "<h1>Snack bar</h1>",
  "<ul>",
  '  <li>Pretzel: <span class="price">3</span></li>',
  '  <li>Apple: <span class="price">2</span></li>',
  '  <li>Muffin: <span class="price">4</span></li>',
  '  <li>Juice: <span class="price">5</span></li>',
  "</ul>",
);
const snacksStart = '// Add " coins" after every price.\n';

const shelf = page(
  "Shelf",
  '<ul id="shelf">',
  '  <li class="book">Atlas</li>',
  '  <li class="book done">Birds</li>',
  '  <li class="book">Clocks</li>',
  '  <li class="book done">Dunes</li>',
  "</ul>",
  '<p class="done">All shelves checked.</p>',
);
const shelfScript =
  'console.log(document.querySelectorAll("li").length);\nconsole.log(document.querySelectorAll(".done").length);\nconsole.log(document.querySelector(".done").textContent);\nconsole.log(document.querySelectorAll("li.done").length);\nconsole.log(document.querySelector("#shelf .book").textContent);\nconsole.log(document.querySelector("#books"));\n';

const loans = page(
  "Loans",
  "<h1>Loans</h1>",
  "<ul>",
  '  <li class="overdue">Atlas of Rivers</li>',
  "  <li>Birds of the Coast</li>",
  '  <li class="overdue">Clockwork Basics</li>',
  "</ul>",
);
const loansScript = (selector: string) =>
  `const late = document.querySelectorAll("${selector}");\nfor (const book of late) {\n  book.textContent = \`\${book.textContent} (overdue)\`;\n}\n`;

const bakery = page(
  "Bakery",
  "<h1>Bakery</h1>",
  '<ul id="bread">',
  '  <li data-stock="4">Rye</li>',
  '  <li data-stock="0">Spelt</li>',
  '  <li data-stock="0">Seeded</li>',
  "</ul>",
  '<ul id="cakes">',
  '  <li data-stock="0">Lemon</li>',
  '  <li data-stock="2">Carrot</li>',
  "</ul>",
  '<p id="sold-out">Sold-out breads: ?</p>',
);
const bakeryStart = "// Count the sold-out breads, then show the count.\n";

export default defineLesson({
  slug: "selecting-elements",
  track: "the-dom",
  title: "Selecting elements",
  summary:
    "Find elements by tag, id, class and attribute with querySelector, get every match as a NodeList with querySelectorAll, loop over it with for...of, and search inside one element.",
  minutes: 25,
  access: "pro",
  concepts: ["dom", "css-selectors", "query-selector", "node-list", "for-of", "null"],
  glossary: ["css-selector", "query-selector", "node-list"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-query-selector.mdx"),
      example: {
        files: {
          "index.html": stall,
          "main.js":
            'const total = document.querySelector("#total");\nconst firstPrice = document.querySelector(".price");\nconsole.log(firstPrice.textContent);\ntotal.textContent = "Total: 9";\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "due-friday",
        type: "code",
        prompt:
          "The book's due day has moved. Use `querySelector` to select the element whose id is `due`, and change its text to `Friday`. The book title must stay as it is.",
        mode: "dom",
        starter: { "index.html": libraryCard, "main.js": libraryStart },
        solution: {
          "index.html": libraryCard,
          "main.js": `${libraryStart}const due = document.querySelector("#due");\ndue.textContent = "Friday";\n`,
        },
        wrongExample: {
          "index.html": libraryCard,
          "main.js": `${libraryStart}const due = document.querySelector("span");\ndue.textContent = "Friday";\n`,
        },
        checks: [
          {
            type: "dom",
            selector: "#due",
            text: "Friday",
            message: "The due day on the card should read Friday.",
          },
          {
            type: "dom",
            selector: "#book",
            text: "Moss and Stone",
            message: "The book title should not change; only the due day should.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "querySelector" },
            message: "Find the element with `querySelector`.",
          },
        ],
        hints: [
          "Which character in a selector means an id?",
          '`#due` matches the element with `id="due"`. A bare `span` matches the first span on the page, which is the book. See the section on querySelector and [CSS selector](/reference/css-selector).',
          'const due = document.querySelector("_due");\ndue.___________ = "Friday";',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-query-selector-all.mdx"),
      example: {
        files: {
          "index.html": stall,
          "main.js":
            'const prices = document.querySelectorAll(".price");\nconsole.log(prices.length);\nconsole.log(prices[0].textContent);\nfor (const price of prices) {\n  price.textContent = `${price.textContent} coins`;\n}\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "price-coins",
        type: "code",
        prompt:
          "Every price on the snack bar menu shows a bare number. Use `querySelectorAll` and a `for...of` loop to add ` coins` after each price, so the first one reads `3 coins`.",
        mode: "dom",
        starter: { "index.html": snacks, "main.js": snacksStart },
        solution: {
          "index.html": snacks,
          "main.js": `${snacksStart}const prices = document.querySelectorAll(".price");\nfor (const price of prices) {\n  price.textContent = \`\${price.textContent} coins\`;\n}\n`,
        },
        wrongExample: {
          "index.html": snacks,
          "main.js": `${snacksStart}const price = document.querySelector(".price");\nprice.textContent = \`\${price.textContent} coins\`;\n`,
        },
        checks: [
          {
            type: "dom",
            selector: ".price",
            text: "3 coins",
            message: "The first price should read `3 coins`.",
          },
          {
            type: "dom",
            selector: "li:last-child .price",
            text: "5 coins",
            message: "Every price should end in ` coins`, down to the last one on the menu.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for-of" },
            message: "Change the prices inside a `for...of` loop.",
          },
        ],
        hints: [
          "`querySelector` only finds one element. Which method finds them all?",
          "`querySelectorAll` gives back a NodeList, and a `for...of` loop visits each element in it. Build the new text from the old with a template literal. See the section on querySelectorAll and [NodeList](/reference/node-list).",
          'const prices = document.________________(".price");\nfor (const price of ______) {\n  price.textContent = `${price.___________} coins`;\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shelf-selectors",
        type: "predict",
        prompt:
          "Read the page and the script, then type the six lines the script prints. Watch which elements each selector matches, and what `querySelector` gives back when nothing matches. Then run it to check.",
        mode: "dom",
        starter: { "index.html": shelf, "main.js": shelfScript },
        solution: { "index.html": shelf, "main.js": shelfScript },
        answer: "4\n3\nBirds\n2\nAtlas\nnull",
        wrongAnswer: "4\n2\nBirds\n2\nAtlas\nnull",
        hints: [
          "Count the matches for each selector, one line at a time. Does `.done` care which tag it is on?",
          "`.done` matches any element with that class, `li.done` only `li` elements with it, and `#shelf .book` finds the first `.book` inside `#shelf`. No match gives `null`. See the section on querySelector and [querySelector](/reference/query-selector).",
          "4\n_\nBirds\n_\nAtlas\n____",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-search-inside.mdx"),
      example: {
        files: {
          "index.html": garden,
          "main.js":
            'const fruit = document.querySelector("#fruit");\nconsole.log(fruit.querySelectorAll("li").length);\nconsole.log(document.querySelectorAll("li").length);\nconsole.log(document.querySelector("#scroe"));\nconsole.log(document.getElementById("veg").children.length);\n',
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "overdue-loans",
        type: "fix",
        prompt:
          "This script should add ` (overdue)` after every overdue book. It runs without an error, but nothing on the page changes. Find the bug and fix it, changing as little as you can.",
        mode: "dom",
        starter: { "index.html": loans, "main.js": loansScript("overdue") },
        solution: { "index.html": loans, "main.js": loansScript(".overdue") },
        checks: [
          {
            type: "dom",
            selector: ".overdue",
            text: "Atlas of Rivers (overdue)",
            message: "The first overdue book should end in ` (overdue)`.",
          },
          {
            type: "dom",
            selector: "li:last-child",
            text: "Clockwork Basics (overdue)",
            message: "Every overdue book should end in ` (overdue)`, including the last one.",
          },
          {
            type: "dom",
            selector: "li:nth-child(2)",
            text: "Birds of the Coast",
            message: "A book that is not overdue should keep its title as it is.",
          },
        ],
        hints: [
          "Print `late.length`. How many elements did the selector find?",
          "A selector without `#` or `.` looks for a tag with that name. Classes need a dot in front. See the section on querySelectorAll and [CSS selector](/reference/css-selector).",
          'const late = document.querySelectorAll("_overdue");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sold-out-breads",
        type: "code",
        prompt:
          'Count only the sold-out breads: the items inside `#bread` whose `data-stock` attribute is `"0"`. Search inside the bread list, so the cakes are not counted. Store the count in a `const` called `soldOut`, then show it in `#sold-out` as `Sold-out breads: 2`.',
        mode: "dom",
        starter: { "index.html": bakery, "main.js": bakeryStart },
        solution: {
          "index.html": bakery,
          "main.js": `${bakeryStart}const bread = document.querySelector("#bread");\nconst soldOut = bread.querySelectorAll('[data-stock="0"]').length;\ndocument.querySelector("#sold-out").textContent = \`Sold-out breads: \${soldOut}\`;\n`,
        },
        wrongExample: {
          "index.html": bakery,
          "main.js": `${bakeryStart}const soldOut = document.querySelectorAll('[data-stock="0"]').length;\ndocument.querySelector("#sold-out").textContent = \`Sold-out breads: \${soldOut}\`;\n`,
        },
        checks: [
          {
            type: "value",
            name: "soldOut",
            expected: 2,
            message: "soldOut should count only the breads whose stock is 0, not the cakes.",
          },
          {
            type: "dom",
            selector: "#sold-out",
            text: "Sold-out breads: 2",
            message: "The paragraph should show the count after `Sold-out breads: `.",
          },
        ],
        hints: [
          "First select the bread list. Then search inside it, not inside `document`.",
          'Any element has `querySelectorAll`, and it searches only inside that element. `[data-stock="0"]` matches by attribute value, and `.length` counts the matches. See the section on searching inside an element and [querySelector](/reference/query-selector).',
          'const bread = document.querySelector("#_____");\nconst soldOut = bread.querySelectorAll(\'[data-stock="_"]\').______;',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "id-selector",
      prompt: 'Which selector matches `<p id="intro">`?',
      options: [
        {
          id: "a",
          text: '`"#intro"`',
          explanation: "Right. `#` in front of a name matches the element with that id.",
        },
        {
          id: "b",
          text: '`".intro"`',
          explanation: "No. A dot matches a class, and this paragraph has an id, not a class.",
        },
        {
          id: "c",
          text: '`"intro"`',
          explanation: "No. A bare name matches a tag, so this looks for an `<intro>` element.",
        },
        {
          id: "d",
          text: '`"p.intro"`',
          explanation: "No. That matches a `p` with the class `intro`, not the id.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "first-match",
      prompt:
        'Three paragraphs have the class `note`. What does `document.querySelector(".note")` give back?',
      options: [
        {
          id: "a",
          text: "The first of the three, in page order",
          explanation: "Right. `querySelector` always gives back just the first match.",
        },
        {
          id: "b",
          text: "All three, as a NodeList",
          explanation: "No. That is what `querySelectorAll` does.",
        },
        {
          id: "c",
          text: "The last of the three",
          explanation: "No. The search runs from the top of the page and stops at the first match.",
        },
        {
          id: "d",
          text: "`null`, because there is more than one",
          explanation: "No. `null` means nothing matched. Several matches are fine.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nothing-matches",
      prompt: "What does `querySelectorAll` give back when nothing on the page matches?",
      options: [
        {
          id: "a",
          text: "An empty NodeList, with a `length` of 0",
          explanation:
            "Right. A loop over it runs zero times, which is why a mistyped selector can fail silently.",
        },
        {
          id: "b",
          text: "`null`",
          explanation: "No. That is what `querySelector` gives back when nothing matches.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. It always gives back a NodeList, even an empty one.",
        },
        {
          id: "d",
          text: "It stops the program with an error",
          explanation: "No. No error appears. Nothing matching is a normal result.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "null-error",
      prompt:
        'Why does `document.querySelector("#scroe").textContent = "1";` stop with a TypeError on a page that has `id="score"`?',
      options: [
        {
          id: "a",
          text: "The typo matches nothing, so `querySelector` gives back `null`, and `null` has no properties",
          explanation:
            "Right. The error is on the line that uses the result, but the cause is the selector.",
        },
        {
          id: "b",
          text: "`textContent` cannot be set to a number in quotes",
          explanation: "No. Any string can be assigned to `textContent`.",
        },
        {
          id: "c",
          text: "`querySelector` only works with class selectors",
          explanation: "No. It takes any CSS selector, ids included.",
        },
        {
          id: "d",
          text: "An id selector needs `getElementById` instead",
          explanation: 'No. `querySelector("#score")` works fine once the spelling matches.',
        },
      ],
      correct: ["a"],
    },
    {
      id: "nodelist-loop",
      prompt:
        "Which of these can you use directly on the NodeList that `querySelectorAll` gives back?",
      options: [
        {
          id: "a",
          text: "A `for...of` loop",
          explanation: "Right. A NodeList can be looped over, and it also has `forEach`.",
        },
        {
          id: "b",
          text: "`.map()`",
          explanation: "No. A NodeList is not an array. Spread it with `[...list]` first.",
        },
        {
          id: "c",
          text: "`.filter()`",
          explanation: "No. That is an array method too, so copy the list into an array first.",
        },
        {
          id: "d",
          text: "`.push()`",
          explanation: "No. You cannot add to a NodeList. It only reports which elements matched.",
        },
      ],
      correct: ["a"],
    },
  ],
});
