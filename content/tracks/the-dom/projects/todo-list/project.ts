import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * index.html is given whole; main.js has a locked header (title, storage key and the elements
 * the code needs). Learners write everything below it, starting from a `state` object.
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 43 },
  { file: "main.js", fromLine: 1, toLine: 13 },
];

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "input"; selector: string; value: string }
  | { type: "submit"; selector: string };

const click = (selector: string): PageEvent => ({ type: "click", selector });
/** Type `text` into the new-item box and submit the form. */
const add = (text: string): PageEvent[] => [
  { type: "input", selector: "#new-item", value: text },
  { type: "submit", selector: "#add-form" },
];
const tick = (n: number) => click(`#list li:nth-child(${n}) .toggle`);
const remove = (n: number) => click(`#list li:nth-child(${n}) .delete`);
const filter = (name: string) => click(`#filters [data-filter="${name}"]`);

/** A dom check on the text of `selector`, optionally after `events`. */
const text = (selector: string, expected: string, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...(events ? { events } : {}),
  message,
});

/** A dom check on how many elements match `selector`, optionally after `events`. */
const count = (selector: string, n: number, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  count: n,
  ...(events ? { events } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const lunch = { text: "Pack a lunch", done: false };
const cat = { text: "Feed the cat", done: true };

export default defineProject({
  slug: "todo-list",
  track: "the-dom",
  title: "To-do list",
  pitch:
    "Build a to-do list that remembers. You will keep every to-do in one state object and draw the whole list from it, add items with a form that refuses blank entries, tick items off and delete them with a single listener on the list, count what is left, filter the view, clear finished items, and save everything with localStorage so your list is still there when you come back.",
  minutes: 180,
  access: "pro",
  concepts: [
    "rendering-from-state",
    "forms",
    "event-delegation",
    "data-attributes",
    "class-list",
    "array-filter",
    "local-storage",
    "json",
  ],
  prerequisites: [
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/forms-and-validation",
    "the-dom/bubbling-and-delegation",
    "the-dom/local-storage",
    "the-dom/rendering-from-state",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/objects",
    "arrays-and-objects/json",
  ],
  mode: "dom",
  helpers: [],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a to-do list that remembers.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "State and render, forms, delegation, filters and localStorage.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished list: add, tick, delete, filter and clear.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "one-state-one-render",
      title: "One state, one render",
      summary: "Keep the data in one object and draw the page from it.",
      kind: "concept",
      body: mdx("steps/04-one-state-one-render.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <ul id="shelf"></ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const shelf = document.querySelector("#shelf");\n\nconst state = {\n  books: [\n    { title: "Night Garden", read: true },\n    { title: "Salt and Stone", read: false },\n  ],\n};\n\nfunction createBook(book) {\n  const li = document.createElement("li");\n  li.textContent = book.read ? `${book.title} (read)` : book.title;\n  return li;\n}\n\nfunction render() {\n  shelf.innerHTML = "";\n  for (const book of state.books) {\n    shelf.append(createBook(book));\n  }\n}\n\nrender();\nstate.books.push({ title: "Paper Moons", read: false });\nrender();\nconsole.log(shelf.children.length);\n',
        },
        mode: "dom",
      },
    },
    {
      id: "render-the-list",
      title: "Render the list",
      summary: "Draw one list item for each to-do in state.",
      kind: "practice",
      body: mdx("steps/05-render-the-list.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "render-items",
          text: "Write `createItem(item)`, which returns an `<li>` holding a `<span>` with the class `text` and the to-do's text, and `render()`, which empties `#list` and appends one item for each to-do in `state.items`. Call `render()` at the bottom of the file.",
          checks: [
            count(
              "#list li",
              2,
              "When the page loads, the list should show one item for each to-do in `state.items`.",
            ),
            text(
              "#list li:nth-child(1) .text",
              "Water the plants",
              "The first item should show the first to-do's text inside a span with the class `text`.",
            ),
            text(
              "#list li:nth-child(2) .text",
              "Return library books",
              "The second item should show the second to-do's text inside a span with the class `text`.",
            ),
          ],
          hints: [
            "`createItem` makes two elements, puts the span inside the li and returns the li. `render` loops over `state.items` and appends what `createItem` returns.",
            "`document.createElement` makes an element, `className` sets its class and `append` puts one element inside another. Return the finished element from the [function](/reference/function). See the [rendering from state](/lessons/the-dom/rendering-from-state) lesson.",
            'function createItem(item) {\n  const li = document._____________("li");\n  const text = document.createElement("____");\n  text.className = "____";\n  text.textContent = item.____;\n  li.______(text);\n  return __;\n}\n\nfunction render() {\n  list.innerHTML = "";\n  for (const item of state._____) {\n    list.append(__________(item));\n  }\n}\n\nrender();',
          ],
        },
      ],
      filesAfter: files("after/render-the-list"),
    },
    {
      id: "handling-a-form",
      title: "Handling a form",
      summary: "Listen for submit, stop the reload, and check the input before using it.",
      kind: "concept",
      body: mdx("steps/06-handling-a-form.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <form id="greet-form">\n      <label for="name">Your name</label>\n      <input id="name" type="text" />\n      <button type="submit">Greet me</button>\n    </form>\n    <p id="reply"></p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const greetForm = document.querySelector("#greet-form");\nconst nameBox = document.querySelector("#name");\nconst reply = document.querySelector("#reply");\n\nfunction greet(event) {\n  event.preventDefault();\n  const typed = nameBox.value.trim();\n  if (typed === "") {\n    reply.textContent = "Please type your name.";\n    return;\n  }\n  reply.textContent = `Hello, ${typed}!`;\n  nameBox.value = "";\n}\n\ngreetForm.addEventListener("submit", greet);\nconsole.log("Type a name and press Enter.");\n',
        },
        mode: "dom",
      },
    },
    {
      id: "add-items",
      title: "Add items",
      summary: "Add a to-do when the form is submitted, and refuse blank ones.",
      kind: "practice",
      body: mdx("steps/07-add-items.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "add-on-submit",
          text: "When the form is submitted, stop the page from reloading, push `{ text, done: false }` with the trimmed text onto `state.items`, empty the box and call `render()`.",
          checks: [
            count(
              "#list li",
              3,
              "Submitting the form with some text should add one item to the list.",
              add("Buy milk"),
            ),
            text(
              "#list li:nth-child(3) .text",
              "Buy milk",
              "The new item should appear at the end of the list with the text that was typed.",
              add("Buy milk"),
            ),
            count(
              "#list li",
              4,
              "Each submission should add exactly one item, so two submissions add two.",
              [...add("Buy milk"), ...add("Call the dentist")],
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "preventDefault" },
              message:
                "Call `event.preventDefault()` in your submit listener, so the browser does not reload the page and lose the list.",
            },
          ],
          hints: [
            'Write a function that takes the `event`, and pass it to `form.addEventListener("submit", ...)`.',
            "`event.preventDefault()` stops the reload, `input.value.trim()` gives the typed text without spaces at the ends, and `push` adds an [object](/lessons/arrays-and-objects/objects) to the [array](/reference/array). See the Handling a form step.",
            'function addItem(event) {\n  event.______________();\n  const text = input.value.____();\n  state.items.____({ text: text, done: _____ });\n  input.value = "";\n  ______();\n}\n\nform.addEventListener("______", addItem);',
          ],
        },
        {
          id: "refuse-blank",
          text: "If the trimmed text is empty, add nothing and show `Type a to-do first.` in `#error`. Clear the message when a to-do is added.",
          checks: [
            text(
              "#error",
              "Type a to-do first.",
              "Submitting a blank to-do should show the message from the task in `#error`.",
              add("   "),
            ),
            count("#list li", 2, "Submitting only spaces should not add an item.", add("   ")),
            text(
              "#error",
              "",
              "Once a real to-do is added, the message in `#error` should disappear.",
              [...add("   "), ...add("Buy milk")],
            ),
          ],
          hints: [
            "Check the trimmed text before you push. If it is empty, set the message and `return` straight away.",
            'An early `return` ends the listener before the push, like a guard clause. Compare with `===` against the empty string, and set `textContent` to `""` to clear a message. See the [forms and validation](/lessons/the-dom/forms-and-validation) lesson.',
            'const text = input.value.trim();\nif (text === __) {\n  errorLine.textContent = "Type a to-do first.";\n  ______;\n}\nerrorLine.textContent = __;',
          ],
        },
      ],
      filesAfter: files("after/add-items"),
    },
    {
      id: "richer-items",
      title: "Richer items",
      summary: "Build an item from several elements, and switch a class from the data.",
      kind: "concept",
      body: mdx("steps/08-richer-items.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <head>\n    <style>\n      .sold-out { color: #7b8794; text-decoration: line-through; }\n    </style>\n  </head>\n  <body style="font-family: system-ui, sans-serif">\n    <ul id="menu"></ul>\n    <p id="summary"></p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const menu = document.querySelector("#menu");\nconst summary = document.querySelector("#summary");\n\nconst dishes = [\n  { name: "Soup", soldOut: false },\n  { name: "Pie", soldOut: true },\n  { name: "Salad", soldOut: false },\n];\n\nfunction createDish(dish) {\n  const li = document.createElement("li");\n  li.classList.toggle("sold-out", dish.soldOut);\n  const box = document.createElement("input");\n  box.type = "checkbox";\n  box.checked = dish.soldOut;\n  const name = document.createElement("span");\n  name.textContent = dish.name;\n  li.append(box, name);\n  return li;\n}\n\nfunction dishText(n) {\n  if (n === 1) {\n    return "1 dish available";\n  }\n  return `${n} dishes available`;\n}\n\nfor (const dish of dishes) {\n  menu.append(createDish(dish));\n}\nconst available = dishes.filter((dish) => !dish.soldOut).length;\nsummary.textContent = dishText(available);\nconsole.log(dishText(1), "/", dishText(0));\n',
        },
        mode: "dom",
      },
    },
    {
      id: "done-and-count",
      title: "Done items and a count",
      summary: "Show which to-dos are done, and how many are left.",
      kind: "practice",
      body: mdx("steps/09-done-and-count.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "show-done",
          text: "In `createItem`, put a checkbox with the class `toggle` before the text, ticked when the to-do is done, and give the `<li>` the class `done` when the to-do is done.",
          checks: [
            count(
              "#list li .toggle",
              2,
              "Every item should start with a checkbox that has the class `toggle`.",
            ),
            {
              type: "dom",
              selector: "#list li:nth-child(2)",
              class: "done",
              message: "The second sample to-do is done, so its item should have the class `done`.",
            },
            count("#list li.done", 1, "Only done to-dos should have the class `done`."),
          ],
          hints: [
            "Create an `input` element, set its `type`, `className` and `checked`, and append it before the span. Then switch the class on the li from `item.done`.",
            '`classList.toggle("done", item.done)` adds the class when the [boolean](/reference/boolean) is true and leaves it off when it is false. `append` takes several elements at once, in order. See the Richer items step.',
            'li.classList.______("done", item.____);\n\nconst box = document.createElement("_____");\nbox.type = "________";\nbox.className = "______";\nbox.checked = item.____;\n\nli.append(___, text);',
          ],
        },
        {
          id: "count-left",
          text: "Write `countText(n)`, which returns `1 item left` for 1 and `n items left` for any other number, and make `render` show the number of to-dos that are not done in `#count`.",
          checks: [
            call("countText", [1], "1 item left", "`countText(1)` should use the word item."),
            call("countText", [2], "2 items left", "`countText(2)` should use the word items."),
            call("countText", [0], "0 items left", "`countText(0)` should use the word items too."),
            text(
              "#count",
              "1 item left",
              "When the page loads, `#count` should say how many to-dos are not done yet.",
            ),
            text(
              "#count",
              "2 items left",
              "Adding a to-do should update the count.",
              add("Buy milk"),
            ),
          ],
          hints: [
            "Count the to-dos that are not done with `filter`, then pass the count to `countText` and put the answer in `#count`.",
            "`state.items.filter((item) => !item.done)` keeps the to-dos that are not done, and its `length` is how many there are. `countText` needs one `if` for the number 1. See the Richer items step.",
            'function countText(n) {\n  if (n === _) {\n    return "1 item left";\n  }\n  return `${_} items left`;\n}\n\n// at the end of render():\nconst left = state.items.______((item) => !item.done).______;\ncountLine.textContent = _________(left);',
          ],
        },
      ],
      filesAfter: files("after/done-and-count"),
    },
    {
      id: "one-listener-for-the-list",
      title: "One listener for the list",
      summary: "Let clicks bubble up to the list, and find the item they came from.",
      kind: "concept",
      body: mdx("steps/10-one-listener-for-the-list.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <ul id="team"></ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const team = document.querySelector("#team");\nconst players = ["Ana", "Ben", "Chen"];\n\nfunction render() {\n  team.innerHTML = "";\n  for (const name of players) {\n    const li = document.createElement("li");\n    li.dataset.index = players.indexOf(name);\n    const label = document.createElement("span");\n    label.textContent = `${name} `;\n    const bench = document.createElement("button");\n    bench.className = "bench";\n    bench.textContent = "Bench";\n    li.append(label, bench);\n    team.append(li);\n  }\n}\n\nteam.addEventListener("click", (event) => {\n  const li = event.target.closest("li");\n  if (li === null) {\n    return;\n  }\n  console.log("Clicked inside item", li.dataset.index);\n  if (event.target.matches(".bench")) {\n    players.splice(Number(li.dataset.index), 1);\n    render();\n  }\n});\n\nrender();\n',
        },
        mode: "dom",
      },
    },
    {
      id: "tick-and-delete",
      title: "Tick and delete",
      summary: "Tick to-dos off and delete them, with one listener on the list.",
      kind: "practice",
      body: mdx("steps/11-tick-and-delete.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "tick-off",
          text: "Give each `<li>` a `data-index` with its place in `state.items`. Then add one click listener to `list` that, when a `.toggle` checkbox is clicked, flips that to-do's `done` and calls `render()`.",
          checks: [
            {
              type: "dom",
              selector: "#list li:nth-child(1)",
              class: "done",
              events: [tick(1)],
              message: "Ticking the first to-do should mark it as done.",
            },
            count("#list li.done", 0, "Unticking a done to-do should mark it as not done again.", [
              tick(2),
            ]),
            text("#count", "0 items left", "Ticking a to-do off should update the count.", [
              tick(1),
            ]),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "addEventListener", object: "list" },
              message:
                "Listen for clicks on `list` itself, once, instead of adding a listener to every checkbox.",
            },
          ],
          hints: [
            "In `createItem`, set `li.dataset.index`. In the listener, find the clicked item with `closest`, read its index, and check what was clicked with `matches`.",
            'A click on a checkbox bubbles up to the list, and `event.target` is the checkbox. `event.target.closest("li")` finds its item, and `dataset.index` gives back its place as text. See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.',
            '// in createItem(item, index):\nli.dataset.index = _____;\n\nfunction handleListClick(event) {\n  const li = event.target.closest("__");\n  if (li === null) {\n    return;\n  }\n  const index = Number(li.dataset._____);\n  if (event.target.matches(".______")) {\n    state.items[index].done = !state.items[index].____;\n    render();\n  }\n}\n\nlist.addEventListener("_____", handleListClick);',
          ],
        },
        {
          id: "delete-items",
          text: "Add a `Delete` button with the class `delete` at the end of each item. In the same list listener, when a `.delete` button is clicked, remove that to-do from `state.items` and call `render()`.",
          checks: [
            count("#list li", 1, "Deleting a to-do should remove its item from the list.", [
              remove(1),
            ]),
            text(
              "#list li .text",
              "Return library books",
              "Deleting the first to-do should leave the second one.",
              [remove(1)],
            ),
            text(
              "#list li .text",
              "Water the plants",
              "Deleting the second to-do should leave the first one: remove the to-do at the clicked item's index.",
              [remove(2)],
            ),
          ],
          hints: [
            "Make the button in `createItem` like the checkbox, then add an `else if` for `.delete` in your list listener.",
            "`state.items.splice(index, 1)` removes one item from an [array](/reference/array) at `index`. Give the button `type` `button` so it never submits anything. See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.",
            '// in createItem:\nconst remove = document.createElement("______");\nremove.type = "button";\nremove.className = "______";\nremove.textContent = "______";\nli.append(box, text, ______);\n\n// in handleListClick:\n} else if (event.target.matches(".______")) {\n  state.items.______(index, 1);\n  render();\n}',
          ],
        },
      ],
      filesAfter: files("after/tick-and-delete"),
    },
    {
      id: "filtering-the-view",
      title: "Filtering the view",
      summary: "Keep the filter in state and draw only the items it lets through.",
      kind: "concept",
      body: mdx("steps/12-filtering-the-view.mdx"),
      example: {
        files: {
          "main.js":
            'const state = {\n  scores: [12, 47, 8, 30],\n  filter: "high",\n};\n\nfunction visibleScores() {\n  if (state.filter === "high") {\n    return state.scores.filter((score) => score >= 20);\n  }\n  if (state.filter === "low") {\n    return state.scores.filter((score) => score < 20);\n  }\n  return state.scores;\n}\n\nfor (const score of visibleScores()) {\n  console.log(score, "is at index", state.scores.indexOf(score));\n}\n\nstate.scores = state.scores.filter((score) => score !== 8);\nconsole.log(state.scores);\n',
        },
        mode: "console",
      },
    },
    {
      id: "filters-and-clean-up",
      title: "Filters and clean-up",
      summary: "Show all, active or done to-dos, and clear the finished ones.",
      kind: "practice",
      body: mdx("steps/13-filters-and-clean-up.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "filter-buttons",
          text: "Write `visibleItems()`, which returns the to-dos that match `state.filter` (`all`, `active` or `done`), and make `render` draw only those. When a button in `#filters` is clicked, set `state.filter` from its `data-filter` and call `render()`.",
          checks: [
            count(
              "#list li",
              1,
              "The Active button should show only the to-dos that are not done.",
              [filter("active")],
            ),
            text(
              "#list li .text",
              "Return library books",
              "The Done button should show only the to-dos that are done.",
              [filter("done")],
            ),
            count("#list li", 2, "The All button should show every to-do again.", [
              filter("done"),
              filter("all"),
            ]),
            text(
              "#count",
              "2 items left",
              "Unticking a to-do in the Done view should change that to-do: keep each item's index as its place in `state.items`.",
              [filter("done"), tick(1)],
            ),
          ],
          hints: [
            "`visibleItems` returns a filtered copy for `active` and `done`, and the whole list for `all`. In `render`, loop over `visibleItems()` and use `state.items.indexOf(item)` for the index.",
            "`array.filter` keeps the items for which the test [callback](/reference/callback) returns true. A button's `data-filter` attribute is `button.dataset.filter`. See the Filtering the view step.",
            'function visibleItems() {\n  if (state.filter === "______") {\n    return state.items.filter((item) => !item.done);\n  }\n  if (state.filter === "____") {\n    return state.items.______((item) => item.done);\n  }\n  return state.items;\n}\n\nfunction handleFilterClick(event) {\n  const button = event.target.closest("______");\n  if (button === null) {\n    return;\n  }\n  state.filter = button.dataset.______;\n  render();\n}\n\nfilterBar.addEventListener("click", _________________);',
          ],
        },
        {
          id: "active-filter-button",
          text: "In `render`, give the filter button that matches `state.filter` the class `active`, and take it away from the others.",
          checks: [
            {
              type: "dom",
              selector: '#filters [data-filter="done"]',
              class: "active",
              events: [filter("done")],
              message: "After the Done button is clicked, it should have the class `active`.",
            },
            count(
              "#filters .active",
              1,
              "Only one filter button should have the class `active` at a time.",
              [filter("done")],
            ),
          ],
          hints: [
            "Loop over the three buttons in `filterBar` and switch the class on each one.",
            '`filterBar.querySelectorAll("button")` finds every button inside it, and `classList.toggle("active", test)` sets the class from a [boolean](/reference/boolean). See the [text, attributes and classes](/lessons/the-dom/text-attributes-classes) lesson.',
            'for (const button of filterBar.________________("button")) {\n  button.classList.______("active", button.dataset.______ === state.______);\n}',
          ],
        },
        {
          id: "clear-completed",
          text: "When Clear completed is clicked, keep only the to-dos that are not done in `state.items`, and call `render()`.",
          checks: [
            text(
              "#list li .text",
              "Water the plants",
              "Clear completed should remove the done to-dos and keep the others.",
              [click("#clear-done")],
            ),
            count(
              "#list li",
              1,
              "After Clear completed, only the to-dos that are not done should be left.",
              [click("#clear-done")],
            ),
            count(
              "#list li",
              0,
              "When every to-do is done, Clear completed should empty the list.",
              [tick(1), click("#clear-done")],
            ),
          ],
          hints: [
            "Replace `state.items` with a filtered copy, then draw the page again.",
            "`state` is a `const`, but its [properties](/reference/property) can still be given new values, so `state.items = ...` is allowed. See the Filtering the view step.",
            'function clearDone() {\n  state.items = state.items.______((item) => !item.____);\n  ______();\n}\n\nclearButton.addEventListener("_____", clearDone);',
          ],
        },
      ],
      filesAfter: files("after/filters-and-clean-up"),
    },
    {
      id: "saving-with-local-storage",
      title: "Saving with localStorage",
      summary: "Store the list as JSON text, and read it back when the page starts.",
      kind: "concept",
      body: mdx("steps/14-saving-with-local-storage.mdx"),
      example: {
        files: {
          "main.js":
            'const KEY = "hoist-example-settings";\n\nconsole.log(localStorage.getItem(KEY));\n\nconst settings = { theme: "dark", size: 18 };\nlocalStorage.setItem(KEY, JSON.stringify(settings));\nconsole.log(localStorage.getItem(KEY));\n\nconst back = JSON.parse(localStorage.getItem(KEY));\nconsole.log(back.size + 2);\n\nlocalStorage.setItem("plain", settings);\nconsole.log(localStorage.getItem("plain"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "save-and-restore",
      title: "Save and restore",
      summary: "Load the saved list when the page starts, and save it after every change.",
      kind: "practice",
      body: mdx("steps/15-save-and-restore.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "load-on-start",
          text: "Start `state.items` as an empty list. Write `loadItems()`, which returns the list saved under `STORAGE_KEY`, or `[]` when nothing is saved. Write `start()`, which puts `loadItems()` into `state.items` and calls `render()`, and call `start()` instead of `render()` at the bottom.",
          checks: [
            call(
              "loadItems",
              [],
              [],
              "When nothing has been saved yet, `loadItems()` should return an empty list.",
            ),
            count(
              "#list li",
              0,
              "When nothing is saved, the list should start empty instead of showing the sample to-dos.",
            ),
            text("#count", "0 items left", "An empty list should have nothing left to do."),
          ],
          hints: [
            "`localStorage.getItem` gives `null` when nothing is saved. Return `[]` in that case, and the parsed text otherwise.",
            "`JSON.parse(text)` turns JSON text back into arrays and objects. Compare with `null` using `===`. See the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "function loadItems() {\n  const saved = localStorage.getItem(___________);\n  if (saved === ____) {\n    return __;\n  }\n  return JSON._____(saved);\n}\n\nfunction start() {\n  state.items = _________();\n  render();\n}\n\nstart();",
          ],
        },
        {
          id: "save-on-change",
          text: "Write `saveItems(items)`, which stores `items` as JSON under `STORAGE_KEY`, and call `saveItems(state.items)` at the start of `render`, so every change is saved.",
          checks: [
            count(
              "#list li",
              1,
              "Adding a to-do to the empty list should show one item.",
              add("Buy milk"),
            ),
            call(
              "loadItems",
              [],
              [{ text: "Buy milk", done: false }],
              "After a to-do is added, `loadItems()` should read it back, so the list must be saved every time it changes.",
            ),
            count("#list li.done", 1, "Ticking the new to-do off should mark it as done.", [
              ...add("Buy milk"),
              tick(1),
            ]),
            call(
              "loadItems",
              [],
              [{ text: "Buy milk", done: true }],
              "After a to-do is ticked off, `loadItems()` should read it back as done.",
            ),
            call(
              "saveItems",
              [[lunch, cat]],
              undefined,
              "`saveItems(items)` should store the list it is given and return nothing.",
            ),
            call("start", [], undefined, "`start()` should run without an error."),
            call(
              "visibleItems",
              [],
              [lunch, cat],
              "After two to-dos are saved, `start()` should load them into `state.items`.",
            ),
          ],
          hints: [
            "`saveItems` is one line. Then add one call at the top of `render`: everything that changes the list ends by calling `render`.",
            "`localStorage.setItem(key, text)` stores text, and `JSON.stringify(value)` turns an [array](/reference/array) of objects into JSON text. See the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "function saveItems(items) {\n  localStorage.setItem(___________, JSON._________(items));\n}\n\nfunction render() {\n  saveItems(_____.items);\n  // ... the rest of render\n}",
          ],
        },
      ],
      filesAfter: files("after/save-and-restore"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "State, render, forms, delegation, filters and saving.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your list further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Let a double-click on a to-do's text turn it into a text box, and save the new text when Enter is pressed.",
    "Save state.filter as well as the items, so the list reopens with the same filter selected.",
    "Hide the Clear completed button while no to-do is done, and show 'Nothing to do' when the visible list is empty.",
  ],
});
