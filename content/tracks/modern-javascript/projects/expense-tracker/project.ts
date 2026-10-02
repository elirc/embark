import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Seven learner files. index.html and sample.js are given whole; the other modules keep a
 * locked title comment (main.js: lines 1 and 2; storage.js and render.js: the title and the
 * line below it). main.js starts with `state`, `shownExpenses()`, `draw()` and `update(next)`
 * so the steps are about the modules; learners add imports, listeners and the pure functions.
 *
 * As in markdown-renderer, the second module script in index.html (`export * from ...`) lets
 * `call` checks reach the modules' exports. Persistence follows todo-list: project checks run
 * with empty storage, so saving is proved by a `dom` check with events followed by
 * `call loadExpenses`, and restoring by `call saveExpenses`, `call start`, then
 * `call shownExpenses` (a zero-argument reader in main.js).
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 73 },
  { file: "sample.js", fromLine: 1, toLine: 9 },
  { file: "main.js", fromLine: 1, toLine: 2 },
  { file: "state.js", fromLine: 1, toLine: 1 },
  { file: "format.js", fromLine: 1, toLine: 1 },
  { file: "storage.js", fromLine: 1, toLine: 2 },
  { file: "render.js", fromLine: 1, toLine: 2 },
];

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "input" | "change"; selector: string; value: string }
  | { type: "submit"; selector: string };

/** Fill in the form and submit it. */
const add = (description: string, amount: string, date: string, category: string): PageEvent[] => [
  { type: "input", selector: "#description", value: description },
  { type: "input", selector: "#amount", value: amount },
  { type: "input", selector: "#date", value: date },
  { type: "change", selector: "#category", value: category },
  { type: "submit", selector: "#expense-form" },
];
const addTea = add("Tea", "3.50", "2026-04-20", "food");
const remove = (n: number): PageEvent => ({
  type: "click",
  selector: `#expenses tr:nth-child(${n}) .delete`,
});
const month = (value: string): PageEvent => ({ type: "change", selector: "#month", value });
const sortBy = (value: string): PageEvent => ({ type: "change", selector: "#sort", value });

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

/** The first and n-th rows of the table. */
const row = (n: number, cell: string) => `#expenses tr:nth-child(${n}) .${cell}`;

// The sample data in sample.js, by id.
const groceries = {
  id: 1,
  description: "Groceries",
  cents: 4275,
  date: "2026-03-02",
  category: "food",
};
const busPass = {
  id: 2,
  description: "Bus pass",
  cents: 3000,
  date: "2026-03-05",
  category: "transport",
};
const cinema = {
  id: 3,
  description: "Cinema tickets",
  cents: 2400,
  date: "2026-03-14",
  category: "fun",
};
const lamp = { id: 4, description: "Desk lamp", cents: 3599, date: "2026-03-21", category: "home" };
const lunch = {
  id: 5,
  description: "Market lunch",
  cents: 1650,
  date: "2026-04-03",
  category: "food",
};
const train = {
  id: 6,
  description: "Train ticket",
  cents: 1875,
  date: "2026-04-09",
  category: "transport",
};
const sample = [groceries, busPass, cinema, lamp, lunch, train];
const tea = { description: "Tea", cents: 350, date: "2026-04-20", category: "food" };

const stateOf = (expenses: unknown[], extra: Record<string, string> = {}) => ({
  expenses,
  month: "all",
  sort: "date",
  ...extra,
});

export default defineProject({
  slug: "expense-tracker",
  track: "modern-javascript",
  title: "Expense tracker",
  pitch:
    "Build an expense tracker from six modules. You will format money and dates with Intl so they read naturally, add and delete expenses with pure functions that return a new state instead of changing the old one, filter by month, sort by amount, total each category, and save everything to localStorage with a custom error type that keeps a damaged save from breaking the page.",
  minutes: 210,
  access: "pro",
  concepts: [
    "modules",
    "intl",
    "immutability",
    "pure-functions",
    "custom-errors",
    "try-catch",
    "local-storage",
    "nullish-coalescing",
  ],
  prerequisites: [
    "modern-javascript/import-and-export",
    "modern-javascript/optional-chaining-and-nullish",
    "modern-javascript/dates-numbers-intl",
    "modern-javascript/error-types",
    "modern-javascript/structuring-programs",
    "objects-and-classes/inheritance",
    "objects-and-classes/immutability",
    "the-dom/bubbling-and-delegation",
    "the-dom/local-storage",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/reduce",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: an expense tracker built from modules.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Intl, immutable state, totals and safe storage.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished tracker: add, delete, filter, sort and total.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom", entry: "index.html" },
    },
    {
      id: "formatting-for-people",
      title: "Formatting for people",
      summary: "Money in cents, Intl.NumberFormat and Intl.DateTimeFormat.",
      kind: "concept",
      body: mdx("steps/04-formatting-for-people.mdx"),
      example: {
        files: files("examples/formatting-for-people"),
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "money-and-dates",
      title: "Money and dates",
      summary: "Format amounts as dollars and dates as short US dates.",
      kind: "practice",
      body: mdx("steps/05-money-and-dates.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "format-money",
          text: 'In `format.js`, make `formatMoney(cents)` return the amount in US dollars, such as `$42.75` for `4275`, with an `Intl.NumberFormat` for `"en-US"` that has `style: "currency"` and `currency: "USD"`. Create the formatter once, outside the function.',
          checks: [
            call(
              "formatMoney",
              [4275],
              "$42.75",
              "`formatMoney(4275)` should show 4275 cents as dollars and cents.",
            ),
            call(
              "formatMoney",
              [5],
              "$0.05",
              "`formatMoney(5)` should show five cents with two decimal places.",
            ),
            call(
              "formatMoney",
              [123456],
              "$1,234.56",
              "`formatMoney` should group thousands with a comma, as US dollars are written.",
            ),
            text(
              row(1, "amount"),
              "$42.75",
              "The table's amounts should show as dollars, starting with the first row.",
            ),
          ],
          hints: [
            "Make the formatter at the top of the module with `new Intl.NumberFormat(...)`, then call its `format` method inside `formatMoney`. Remember to turn cents into dollars first.",
            '`Intl.NumberFormat` takes a locale such as `"en-US"` and an options object. Its `format(number)` method returns text. Amounts are stored in cents, so divide by 100. See the [dates, numbers and Intl](/lessons/modern-javascript/dates-numbers-intl) lesson.',
            'const money = new Intl.____________("en-US", { style: "________", currency: "___" });\n\nexport function formatMoney(cents) {\n  return money.______(cents / ___);\n}',
          ],
        },
        {
          id: "format-date",
          text: 'Make `formatDate(isoDate)` turn a date such as `"2026-03-14"` into `Mar 14, 2026`, with an `Intl.DateTimeFormat` for `"en-US"` that has `year: "numeric"`, `month: "short"`, `day: "numeric"` and `timeZone: "UTC"`.',
          checks: [
            call(
              "formatDate",
              ["2026-03-14"],
              "Mar 14, 2026",
              '`formatDate("2026-03-14")` should give the short month, the day and the year.',
            ),
            call(
              "formatDate",
              ["2026-01-01"],
              "Jan 1, 2026",
              "`formatDate` should give the same day in every time zone, so a date at the start of a year stays in that year.",
            ),
            text(
              row(1, "date"),
              "Mar 2, 2026",
              "The table's dates should show as short US dates, starting with the first row.",
            ),
          ],
          hints: [
            "Make a second formatter next to the first one, this time `new Intl.DateTimeFormat(...)`, and format `new Date(isoDate)` with it.",
            'A date written as `"2026-03-14"` means midnight in UTC. Without `timeZone: "UTC"`, a formatter uses the computer\'s own time zone, and west of UTC that is still the day before. See the [dates, numbers and Intl](/lessons/modern-javascript/dates-numbers-intl) lesson.',
            'const day = new Intl.______________("en-US", {\n  year: "numeric",\n  month: "_____",\n  day: "numeric",\n  timeZone: "___",\n});\n\nexport function formatDate(isoDate) {\n  return day.format(new ____(isoDate));\n}',
          ],
        },
      ],
      filesAfter: files("after/money-and-dates"),
    },
    {
      id: "a-new-state-each-time",
      title: "A new state each time",
      summary: "Pure functions that return a new state instead of changing the old one.",
      kind: "concept",
      body: mdx("steps/06-a-new-state-each-time.mdx"),
      example: {
        files: files("examples/a-new-state-each-time"),
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "add-expenses",
      title: "Add expenses",
      summary: "Add expenses from the form with a pure addExpense.",
      kind: "practice",
      body: mdx("steps/07-add-expenses.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "add-on-submit",
          text: "In `state.js`, export `nextId(expenses)`, which returns one more than the largest `id` in the list (1 for an empty list), and `addExpense(state, expense)`, which returns a new state with the expense, given the next id, at the end of a new `expenses` array. In `main.js`, when the form is submitted, stop the reload, build the expense from the four fields with the amount in whole cents, and pass `addExpense(state, expense)` to `update`.",
          checks: [
            call(
              "nextId",
              [[{ id: 1 }, { id: 7 }, { id: 3 }]],
              8,
              "`nextId` should return one more than the largest id in the list, wherever it sits.",
            ),
            call("nextId", [[]], 1, "For an empty list, `nextId` should return 1."),
            call(
              "addExpense",
              [stateOf([groceries, busPass], { month: "2026-03" }), tea],
              stateOf([groceries, busPass, { ...tea, id: 3 }], { month: "2026-03" }),
              "`addExpense` should return a state with the expense at the end, given the next id, and every other part of the state kept.",
            ),
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "methodCall", name: "push" },
              file: "state.js",
              within: "addExpense",
              message:
                "`addExpense` should build a new array instead of pushing into the old one, so the old state never changes.",
            },
            count(
              "#expenses tr",
              7,
              "Submitting the form should add one row to the table.",
              addTea,
            ),
            text(
              row(7, "description"),
              "Tea",
              "The new expense should appear as the last row, with the description that was typed.",
              addTea,
            ),
            text(
              row(7, "amount"),
              "$3.50",
              "The new row should show the typed amount in dollars.",
              addTea,
            ),
            count(
              "#expenses tr",
              7,
              "Adding an expense of 19.99 should add one row.",
              add("Notebook", "19.99", "2026-04-22", "home"),
            ),
            call(
              "shownExpenses",
              [],
              [
                ...sample,
                {
                  id: 7,
                  description: "Notebook",
                  cents: 1999,
                  date: "2026-04-22",
                  category: "home",
                },
              ],
              "The state should hold the new expense with its amount in whole cents, so 19.99 is stored as 1999.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "preventDefault" },
              file: "main.js",
              message:
                "Call `event.preventDefault()` in the submit listener, so the browser does not reload the page.",
            },
          ],
          hints: [
            "`nextId` maps the expenses to their ids and takes the largest. `addExpense` copies the state with spread and gives it a new `expenses` array that also holds the new expense. In `main.js`, the submit listener only builds an object and calls `update`.",
            "`Math.max(0, ...ids)` spreads the ids into separate arguments, and the 0 covers an empty list. `19.99 * 100` is `1998.9999999999998`, so round it with `Math.round`. See the [destructuring and spread](/lessons/arrays-and-objects/destructuring-and-spread) lesson.",
            '// state.js\nexport function nextId(expenses) {\n  return Math.max(0, ...expenses.___((expense) => expense.id)) + _;\n}\n\nexport function addExpense(state, expense) {\n  const added = { ...expense, id: ______(state.expenses) };\n  return { ...state, expenses: [...state.________, added] };\n}\n\n// main.js\nform.addEventListener("submit", (event) => {\n  event.______________();\n  const expense = {\n    description: descriptionBox.value.trim(),\n    cents: Math._____(Number(amountBox.value) * 100),\n    date: dateBox.value,\n    category: categoryBox.value,\n  };\n  update(__________(state, expense));\n});',
          ],
        },
        {
          id: "refuse-bad-input",
          text: "If the description is blank, the amount is not a number above 0, or the date is empty, add nothing and show `Type a description, an amount above 0 and a date.` in `#message`. Clear the message when an expense is added.",
          checks: [
            text(
              "#message",
              "Type a description, an amount above 0 and a date.",
              "Submitting a blank description should show the message from the task in `#message`.",
              add("  ", "3.50", "2026-04-20", "food"),
            ),
            count(
              "#expenses tr",
              6,
              "An amount that is not a number should add nothing.",
              add("Tea", "three", "2026-04-20", "food"),
            ),
            count(
              "#expenses tr",
              6,
              "An amount of 0 should add nothing.",
              add("Tea", "0", "2026-04-20", "food"),
            ),
            count(
              "#expenses tr",
              6,
              "An expense without a date should add nothing.",
              add("Tea", "3.50", "", "food"),
            ),
            text(
              "#message",
              "",
              "Once a good expense is added, the message in `#message` should disappear.",
              [...add("", "3.50", "2026-04-20", "food"), ...addTea],
            ),
          ],
          hints: [
            "Check the expense object before calling `update`. If anything is wrong, set the message and `return` straight away.",
            '`Number("three")` is `NaN`, and every comparison with `NaN` is false, so `!(cents > 0)` is true for `NaN`, 0 and negative amounts alike. See the [forms and validation](/lessons/the-dom/forms-and-validation) lesson.',
            'if (expense.description === "" || !(expense.cents _ 0) || expense.date === __) {\n  message.textContent = "Type a description, an amount above 0 and a date.";\n  ______;\n}\nmessage.textContent = "";',
          ],
        },
      ],
      filesAfter: files("after/add-expenses"),
    },
    {
      id: "ids-not-positions",
      title: "Ids, not positions",
      summary: "Find an expense by its id, and turn data attributes back into numbers.",
      kind: "concept",
      body: mdx("steps/08-ids-not-positions.mdx"),
      example: { files: files("examples/ids-not-positions"), mode: "dom", entry: "index.html" },
    },
    {
      id: "delete-expenses",
      title: "Delete expenses",
      summary: "Remove an expense by id with a pure removeExpense.",
      kind: "practice",
      body: mdx("steps/09-delete-expenses.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "delete-by-id",
          text: "In `state.js`, export `removeExpense(state, id)`, which returns a new state without the expense that has that `id`. In `main.js`, listen for clicks on `table`; when a `.delete` button is clicked, read its row's `data-id` as a number and pass `removeExpense(state, id)` to `update`.",
          checks: [
            call(
              "removeExpense",
              [stateOf([groceries, busPass, cinema], { sort: "amount" }), 2],
              stateOf([groceries, cinema], { sort: "amount" }),
              "`removeExpense` should return a state without the expense that has the given id, and every other part of the state kept.",
            ),
            call(
              "removeExpense",
              [stateOf([groceries]), 9],
              stateOf([groceries]),
              "When no expense has the id, `removeExpense` should leave the list as it is.",
            ),
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "methodCall", name: "splice" },
              file: "state.js",
              message:
                "`removeExpense` should build a new array instead of cutting the old one with `splice`.",
            },
            count("#expenses tr", 5, "Clicking Delete should remove that row.", [remove(1)]),
            text(
              row(1, "description"),
              "Bus pass",
              "Deleting the first expense should leave the second one at the top.",
              [remove(1)],
            ),
            {
              type: "dom",
              selector: '#expenses tr[data-id="3"]',
              exists: false,
              events: [remove(3)],
              message:
                "Deleting the third row should remove the expense with that row's id: compare ids as numbers.",
            },
          ],
          hints: [
            "`removeExpense` keeps every expense whose id is not the one given. In `main.js`, one listener on `table` handles every Delete button: check the clicked element, find its row, and read `row.dataset.id`.",
            '`filter` returns a new array, so the old one never changes. A `data-id` attribute always comes back as text, and `"3" === 3` is false, so convert it with `Number`. See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.',
            '// state.js\nexport function removeExpense(state, id) {\n  return { ...state, expenses: state.expenses.______((expense) => expense.id ___ id) };\n}\n\n// main.js\ntable.addEventListener("click", (event) => {\n  if (!event.target.matches("._____")) {\n    return;\n  }\n  const row = event.target.closest("__");\n  update(removeExpense(state, ______(row.dataset.id)));\n});',
          ],
        },
      ],
      filesAfter: files("after/delete-expenses"),
    },
    {
      id: "views-from-state",
      title: "Views from state",
      summary: "Filter and sort a copy, and keep the choices in the state.",
      kind: "concept",
      body: mdx("steps/10-views-from-state.mdx"),
      example: { files: files("examples/views-from-state"), mode: "console", entry: "main.js" },
    },
    {
      id: "filter-and-sort",
      title: "Filter and sort",
      summary: "Show one month at a time, by date or by amount.",
      kind: "practice",
      body: mdx("steps/11-filter-and-sort.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "filter-by-month",
          text: 'In `state.js`, export `visibleExpenses(state)`, which returns the expenses whose `date` starts with `state.month`, or all of them when the month is `"all"`. In `main.js`, make `shownExpenses()` return `visibleExpenses(state)`, and when `#month` changes, pass a copy of the state with the new `month` to `update`.',
          checks: [
            call(
              "visibleExpenses",
              [stateOf(sample, { month: "2026-04" })],
              [lunch, train],
              "`visibleExpenses` should keep only the expenses of the chosen month.",
            ),
            call(
              "visibleExpenses",
              [stateOf(sample, { month: "2026-05" })],
              [],
              "A month with no expenses should give an empty list.",
            ),
            call(
              "visibleExpenses",
              [stateOf([groceries, lunch])],
              [groceries, lunch],
              'With the month `"all"`, every expense should be shown.',
            ),
            count("#expenses tr", 2, "Choosing April 2026 should show April's two expenses.", [
              month("2026-04"),
            ]),
            count("#expenses tr", 6, "Choosing All months again should show every expense.", [
              month("2026-04"),
              month("all"),
            ]),
          ],
          hints: [
            'Use `filter` with `startsWith` when the month is not `"all"`. In `main.js`, the listener reads `monthSelect.value` and spreads the old state into a new one.',
            'Dates written as `"2026-04-09"` start with their month, `"2026-04"`, so `date.startsWith(month)` tests the month. `{ ...state, month: value }` copies the state with one property changed. See the Views from state step.',
            '// state.js\nexport function visibleExpenses(state) {\n  if (state.month === "___") {\n    return state.expenses;\n  }\n  return state.expenses.______((expense) => expense.date.__________(state.month));\n}\n\n// main.js\nmonthSelect.addEventListener("______", () => {\n  update({ ...state, _____: monthSelect.value });\n});',
          ],
        },
        {
          id: "sort-by-amount",
          text: 'Make `visibleExpenses` return the expenses sorted: oldest first when `state.sort` is `"date"`, largest amount first when it is `"amount"`. Sort a copy, never `state.expenses` itself. In `main.js`, when `#sort` changes, pass a copy of the state with the new `sort` to `update`.',
          checks: [
            call(
              "visibleExpenses",
              [stateOf([lamp, groceries, cinema])],
              [groceries, cinema, lamp],
              'With `sort` set to `"date"`, the oldest expense should come first.',
            ),
            call(
              "visibleExpenses",
              [stateOf([cinema, groceries, lamp], { sort: "amount" })],
              [groceries, lamp, cinema],
              'With `sort` set to `"amount"`, the largest amount should come first.',
            ),
            call(
              "visibleExpenses",
              [stateOf(sample, { month: "2026-04", sort: "amount" })],
              [train, lunch],
              "Filtering and sorting should work together.",
            ),
            text(
              row(2, "description"),
              "Desk lamp",
              "Choosing Amount should put the second-largest expense in the second row.",
              [sortBy("amount")],
            ),
            text(
              row(1, "description"),
              "Train ticket",
              "With April chosen and sorted by amount, the larger April expense should come first.",
              [month("2026-04"), sortBy("amount")],
            ),
          ],
          hints: [
            "Keep the filtered list in a variable, then return a sorted copy of it with a compare function: one for amounts, one for dates.",
            '`sort` changes the array it is called on, and when the month is `"all"` the filtered list is `state.expenses` itself. `[...list]` makes a copy to sort. ISO dates compare correctly as text with `localeCompare`. See the [sorting and searching](/lessons/arrays-and-objects/sorting-and-searching) lesson.',
            'if (state.sort === "______") {\n  return [...inMonth].sort((a, b) => b._____ - a._____);\n}\nreturn [...inMonth].sort((a, b) => a.date.____________(b.date));',
          ],
        },
      ],
      filesAfter: files("after/filter-and-sort"),
    },
    {
      id: "adding-up-by-group",
      title: "Adding up by group",
      summary: "Total values per key with ?? and reduce.",
      kind: "concept",
      body: mdx("steps/12-adding-up-by-group.mdx"),
      example: { files: files("examples/adding-up-by-group"), mode: "console", entry: "main.js" },
    },
    {
      id: "category-totals",
      title: "Category totals",
      summary: "Show a total for each category and for everything shown.",
      kind: "practice",
      body: mdx("steps/13-category-totals.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "totals-by-category",
          text: "In `state.js`, export `categoryTotals(expenses)`, which returns an object with one property per category holding its total in cents. In `render.js`, export `renderTotals(list, totals)`, which fills `list` with one `<li>` per category, with a `data-category` attribute and text such as `food: $59.25`. Make `draw` show the totals of the shown expenses in `totalsList`.",
          checks: [
            call(
              "categoryTotals",
              [sample],
              { food: 5925, transport: 4875, fun: 2400, home: 3599 },
              "`categoryTotals` should add up the cents of each category.",
            ),
            call("categoryTotals", [[]], {}, "No expenses should give an empty object."),
            count("#totals li", 4, "The totals list should have one item per category."),
            text(
              '#totals [data-category="food"]',
              "food: $59.25",
              "The food item should show the category, a colon and its total in dollars.",
            ),
            text(
              '#totals [data-category="food"]',
              "food: $16.50",
              "The totals should follow the month filter: April has one food expense.",
              [month("2026-04")],
            ),
          ],
          hints: [
            "Start with an empty object and loop over the expenses, adding each one's cents to its category's property. In `render.js`, loop over `Object.entries(totals)`.",
            "The first time a category appears, its property is `undefined`; `(totals[key] ?? 0)` starts it at 0. `Object.entries` gives `[key, value]` pairs you can destructure in a `for...of`. See the [optional chaining and nullish coalescing](/lessons/modern-javascript/optional-chaining-and-nullish) lesson.",
            '// state.js\nexport function categoryTotals(expenses) {\n  const totals = {};\n  for (const expense of expenses) {\n    totals[expense.category] = (totals[expense.category] __ 0) + expense._____;\n  }\n  return totals;\n}\n\n// render.js\nexport function renderTotals(list, totals) {\n  list.innerHTML = "";\n  for (const [category, cents] of Object._______(totals)) {\n    const item = document.createElement("li");\n    item.dataset.________ = category;\n    item.textContent = `${category}: ${___________(cents)}`;\n    list.append(item);\n  }\n}\n\n// main.js, in draw():\nrenderTotals(totalsList, categoryTotals(shown));',
          ],
        },
        {
          id: "grand-total",
          text: "In `state.js`, export `totalCents(expenses)`, which adds up every expense's cents with `reduce`. In `render.js`, export `renderGrandTotal(line, cents)`, which shows text such as `Total: $167.99`. Make `draw` show the total of the shown expenses in `grandTotal`.",
          checks: [
            call(
              "totalCents",
              [sample],
              16799,
              "`totalCents` should add up every expense's cents.",
            ),
            call("totalCents", [[]], 0, "No expenses should total 0."),
            text(
              "#grand-total",
              "Total: $167.99",
              "`#grand-total` should show the total of every expense shown, in dollars.",
            ),
            text("#grand-total", "Total: $132.74", "The total should follow the month filter.", [
              month("2026-03"),
            ]),
            text("#grand-total", "Total: $125.24", "Deleting an expense should lower the total.", [
              remove(1),
            ]),
          ],
          hints: [
            "`reduce` with a starting value of 0 adds the cents one by one. `renderGrandTotal` sets one line's text with `formatMoney`.",
            "`reduce((sum, item) => sum + item.cents, 0)` keeps a running total; the 0 is also the answer for an empty list. See the [reduce](/lessons/arrays-and-objects/reduce) lesson.",
            "// state.js\nexport function totalCents(expenses) {\n  return expenses.______((sum, expense) => sum + expense.cents, _);\n}\n\n// render.js\nexport function renderGrandTotal(line, cents) {\n  line.textContent = `Total: ${formatMoney(_____)}`;\n}\n\n// main.js, in draw():\nrenderGrandTotal(grandTotal, __________(shown));",
          ],
        },
      ],
      filesAfter: files("after/category-totals"),
    },
    {
      id: "saving-safely",
      title: "Saving safely",
      summary: "JSON in localStorage, try and catch, and an error type of your own.",
      kind: "concept",
      body: mdx("steps/14-saving-safely.mdx"),
      example: { files: files("examples/saving-safely"), mode: "console", entry: "main.js" },
    },
    {
      id: "save-and-load",
      title: "Save and load",
      summary: "Save after every change, load on start, and survive a damaged save.",
      kind: "practice",
      body: mdx("steps/15-save-and-load.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "save-and-restore",
          text: "In `storage.js`, export `saveExpenses(expenses)`, which stores the list as JSON under `STORAGE_KEY`, and `loadExpenses()`, which returns the saved list, or `null` when nothing is saved. In `main.js`, save `state.expenses` in `update`, and replace the last line with `start()`: it sets `state` to `createState(loadExpenses() ?? SAMPLE_EXPENSES)` and calls `draw()`.",
          checks: [
            call(
              "loadExpenses",
              [],
              null,
              "When nothing has been saved yet, `loadExpenses()` should return `null`.",
            ),
            count("#expenses tr", 7, "Adding an expense should still add a row.", addTea),
            call(
              "loadExpenses",
              [],
              [...sample, { ...tea, id: 7 }],
              "After an expense is added, `loadExpenses()` should read the whole list back, so `update` must save every change.",
            ),
            call(
              "saveExpenses",
              [[lunch]],
              undefined,
              "`saveExpenses(expenses)` should store the list it is given and return nothing.",
            ),
            call("start", [], undefined, "`start()` should run without an error."),
            call(
              "shownExpenses",
              [],
              [lunch],
              "After a list is saved, `start()` should load it into the state instead of the sample.",
            ),
            call("saveExpenses", [[]], undefined, "`saveExpenses([])` should store an empty list."),
            call("start", [], undefined, "`start()` should run without an error."),
            call(
              "shownExpenses",
              [],
              [],
              "A saved empty list is still a saved list: `start()` should show no expenses, not the sample.",
            ),
          ],
          hints: [
            "`saveExpenses` is one line with `JSON.stringify`. `loadExpenses` reads the text, returns `null` if there is none, and parses it otherwise. In `start`, `??` picks the sample only when `loadExpenses()` gives `null`.",
            "`localStorage.getItem` returns `null` for a key that was never set. `??` uses its right side only for `null` or `undefined`, so an empty list `[]` is kept, while `||` would replace it. See the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "// storage.js\nexport function saveExpenses(expenses) {\n  localStorage.setItem(STORAGE_KEY, JSON._________(expenses));\n}\n\nexport function loadExpenses() {\n  const saved = localStorage.getItem(STORAGE_KEY);\n  if (saved === ____) {\n    return null;\n  }\n  return JSON._____(saved);\n}\n\n// main.js\nfunction start() {\n  state = createState(loadExpenses() __ SAMPLE_EXPENSES);\n  draw();\n}\n\nstart();",
          ],
        },
        {
          id: "storage-error",
          text: 'In `storage.js`, export a class `StorageError` that extends `Error` and sets `this.name` to `"StorageError"`, and `parseExpenses(text)`, which returns the list in the JSON text but throws a `StorageError` when the text is not valid JSON or does not hold an array. Use it in `loadExpenses`. In `start`, catch a `StorageError`: show its message in `#message` and use the sample instead.',
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "extends" },
              file: "storage.js",
              message:
                "`storage.js` should declare `StorageError` as a class that extends `Error`.",
            },
            call(
              "parseExpenses",
              ['[{"id":1}]'],
              [{ id: 1 }],
              "`parseExpenses` should return the list held in valid JSON text.",
            ),
            {
              type: "call",
              fn: "parseExpenses",
              args: ["{ not json"],
              throws: { name: "StorageError" },
              message:
                "`parseExpenses` should throw a `StorageError`, with that name, when the text is not valid JSON.",
            },
            {
              type: "call",
              fn: "parseExpenses",
              args: ['{"id":1}'],
              throws: { name: "StorageError" },
              message: "`parseExpenses` should throw a `StorageError` when the JSON is not a list.",
            },
            call(
              "saveExpenses",
              ["broken"],
              undefined,
              "`saveExpenses` should store whatever it is given.",
            ),
            call(
              "start",
              [],
              undefined,
              "When the saved data is not a list, `start()` should catch the `StorageError` instead of stopping.",
            ),
            call(
              "shownExpenses",
              [],
              sample,
              "After a damaged save, `start()` should show the sample expenses.",
            ),
          ],
          hints: [
            "Wrap `JSON.parse` in `try`, and in its `catch` throw a new `StorageError`. After it, check `Array.isArray(data)`. In `start`, put the loading in a `try` block and handle the error in `catch`.",
            "A class that `extends Error` calls `super(message)` in its constructor; setting `this.name` makes the error read `StorageError: ...`. Check `error instanceof StorageError` in the `catch`, and throw anything else again. See the [error types](/lessons/modern-javascript/error-types) lesson.",
            'export class StorageError _______ Error {\n  constructor(message, options) {\n    _____(message, options);\n    this.name = "____________";\n  }\n}\n\nexport function parseExpenses(text) {\n  let data;\n  try {\n    data = JSON.parse(text);\n  } catch (error) {\n    throw new StorageError("The saved expenses are not valid JSON.", { cause: error });\n  }\n  if (!Array.isArray(____)) {\n    throw new StorageError("The saved expenses are not a list.");\n  }\n  return data;\n}\n\n// main.js, in start():\ntry {\n  state = createState(loadExpenses() ?? SAMPLE_EXPENSES);\n  message.textContent = "";\n} catch (error) {\n  if (!(error __________ StorageError)) {\n    throw error;\n  }\n  state = createState(SAMPLE_EXPENSES);\n  message.textContent = `${error.message} Showing the sample expenses instead.`;\n}\ndraw();',
          ],
        },
      ],
      filesAfter: files("after/save-and-load"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Modules, Intl, immutable state, totals and safe storage.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the tracker further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    'Build the month menu from the data: collect each expense\'s month, sort them, and show each one with an Intl.DateTimeFormat that has month: "long" and timeZone: "UTC".',
    "Add an Undo button: keep a list of earlier states in main.js and step back through it. Because no state is ever changed in place, every old one is still intact.",
    "Let people pick a currency and locale, such as euros in Germany, and pass them to the formatters, saving the choice alongside the expenses.",
  ],
});
