import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Capstone: milestones state requirements and acceptance checks; the learner designs the code.
 *
 * - Seven learner files. index.html and data.js are given whole and locked; every module keeps
 *   a locked title comment. The scaffold names every function (with its contract in a comment
 *   and an empty body) and gives the state sketch (`createState`), `update` and `start`.
 * - As in expense-tracker, the second module script in index.html (`export * from ...`) lets
 *   `call` checks reach the pure functions in state.js, format.js and storage.js.
 * - One chart at a time: the default view is categories (milestone 4), then balance (milestone
 *   7). `helperCalls` with `events` (content tooling pass 4) checks that the chart follows the
 *   month (milestone 5) and the view menu (milestone 7).
 * - Immutability is checked by behaviour (Undo after add/delete shows the old list only if the
 *   old array was never changed) and by `structure lacks` push/splice in state.js.
 * - `storage` seeds the saved list (the sample plus an April salary) for every check run.
 *   Milestones 1 to 8 never read storage, so only milestones 9 and 10 see it.
 */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 104 },
  { file: "data.js", fromLine: 1, toLine: 31 },
  { file: "main.js", fromLine: 1, toLine: 2 },
  { file: "state.js", fromLine: 1, toLine: 1 },
  { file: "format.js", fromLine: 1, toLine: 1 },
  { file: "render.js", fromLine: 1, toLine: 1 },
  { file: "storage.js", fromLine: 1, toLine: 1 },
];

interface Transaction {
  id: number;
  date: string;
  description: string;
  type: "income" | "expense";
  category: string;
  cents: number;
}

const tx = (
  id: number,
  date: string,
  description: string,
  type: "income" | "expense",
  category: string,
  cents: number,
): Transaction => ({ id, date, description, type, category, cents });

/** A copy of data.js. */
const SAMPLE: Transaction[] = [
  tx(1, "2026-01-02", "Salary", "income", "salary", 320000),
  tx(2, "2026-01-03", "Rent", "expense", "housing", 120000),
  tx(3, "2026-01-06", "Groceries", "expense", "food", 8450),
  tx(4, "2026-01-10", "Bus pass", "expense", "transport", 6500),
  tx(5, "2026-01-15", "Electricity bill", "expense", "bills", 7320),
  tx(6, "2026-01-21", "Concert tickets", "expense", "fun", 9000),
  tx(7, "2026-01-27", "Groceries", "expense", "food", 9175),
  tx(8, "2026-02-02", "Salary", "income", "salary", 320000),
  tx(9, "2026-02-03", "Rent", "expense", "housing", 120000),
  tx(10, "2026-02-08", "Groceries", "expense", "food", 11240),
  tx(11, "2026-02-12", "Logo design job", "income", "freelance", 45000),
  tx(12, "2026-02-14", "Dinner out", "expense", "fun", 6400),
  tx(13, "2026-02-16", "Phone plan", "expense", "bills", 4500),
  tx(14, "2026-02-22", "Train tickets", "expense", "transport", 3850),
  tx(15, "2026-03-02", "Salary", "income", "salary", 320000),
  tx(16, "2026-03-03", "Rent", "expense", "housing", 120000),
  tx(17, "2026-03-07", "Groceries", "expense", "food", 23960),
  tx(18, "2026-03-11", "Bike repair", "expense", "transport", 14800),
  tx(19, "2026-03-18", "Water bill", "expense", "bills", 3900),
  tx(20, "2026-03-24", "Groceries", "expense", "food", 18200),
  tx(21, "2026-03-28", "Museum trip", "expense", "fun", 2500),
];
const BUDGETS: Record<string, number> = {
  housing: 120000,
  food: 40000,
  transport: 12000,
  bills: 20000,
  fun: 15000,
};
/** What an earlier visit saved: the sample plus April's salary. */
const SAVED = [...SAMPLE, tx(22, "2026-04-01", "Salary", "income", "salary", 320000)];
const STORAGE_KEY = "hoist-budget";

// The reference behaviour, used to compute expected values.
const monthOf = (t: Transaction) => t.date.slice(0, 7);
const inMonth = (list: Transaction[], month: string) =>
  month === "all" ? list : list.filter((t) => monthOf(t) === month);
const monthsIn = (list: Transaction[]) => [...new Set(list.map(monthOf))].sort();
function categoryTotals(list: Transaction[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const t of list) {
    if (t.type === "expense") totals[t.category] = (totals[t.category] ?? 0) + t.cents;
  }
  return totals;
}
const toDollars = (totals: Record<string, number>) =>
  Object.fromEntries(Object.entries(totals).map(([k, cents]) => [k, cents / 100]));
const budgetRows = (totals: Record<string, number>, months: number) =>
  Object.entries(BUDGETS).map(([category, monthly]) => {
    const spent = totals[category] ?? 0;
    return { category, spent, budget: monthly * months, over: spent > monthly * months };
  });
function totalsByType(list: Transaction[]) {
  let income = 0;
  let spending = 0;
  for (const t of list) {
    if (t.type === "income") income += t.cents;
    else spending += t.cents;
  }
  return { income, spending };
}
const savingsRate = (income: number, spending: number) =>
  income === 0 ? 0 : Math.round(((income - spending) / income) * 100);
function runningBalance(list: Transaction[]) {
  const ordered = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  let balance = 0;
  return ordered.map((t) => {
    balance += t.type === "income" ? t.cents : -t.cents;
    return { label: t.date, value: balance / 100 };
  });
}
function summary(list: Transaction[], month: string) {
  const shown = inMonth(list, month);
  const { income, spending } = totalsByType(shown);
  const rows = budgetRows(categoryTotals(shown), month === "all" ? monthsIn(list).length : 1);
  return {
    month,
    income: income / 100,
    spending: spending / 100,
    savingsRate: savingsRate(income, spending),
    spendingByCategory: Object.fromEntries(rows.map((r) => [r.category, r.spent / 100])),
    overBudget: rows.filter((r) => r.over).map((r) => r.category),
  };
}
const byId = (...ids: number[]) => ids.map((id) => SAMPLE.find((t) => t.id === id)!);
const MARCH = byId(15, 16, 17, 18, 19, 20, 21);

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "input" | "change"; selector: string; value: string }
  | { type: "submit"; selector: string };

/** Fill in the form and submit it. */
const add = (
  description: string,
  amount: string,
  date: string,
  type: string,
  category: string,
): PageEvent[] => [
  { type: "input", selector: "#description", value: description },
  { type: "input", selector: "#amount", value: amount },
  { type: "input", selector: "#date", value: date },
  { type: "change", selector: "#type", value: type },
  { type: "change", selector: "#category", value: category },
  { type: "submit", selector: "#transaction-form" },
];
const addBookClub = add("Book club", "18.00", "2026-03-30", "expense", "fun");
const click = (selector: string): PageEvent => ({ type: "click", selector });
const remove = (n: number) => click(`#transactions tr:nth-child(${n}) .delete`);
const undo = click("#undo");
const pick = (selector: string, value: string): PageEvent => ({ type: "change", selector, value });
const month = (value: string) => pick("#month", value);
const search = (value: string): PageEvent => ({ type: "input", selector: "#search", value });
const row = (n: number, cell?: string) =>
  `#transactions tr:nth-child(${n})${cell ? ` .${cell}` : ""}`;

const withEvents = (events?: PageEvent[]) => (events && events.length > 0 ? { events } : {});

/** A dom check on the text of `selector`. */
const text = (selector: string, expected: string, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...withEvents(events),
  message,
});
/** A dom check on how many elements match `selector`. */
const count = (selector: string, n: number, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  count: n,
  ...withEvents(events),
  message,
});
/** A dom check that `selector` matches something (or, with `false`, nothing). */
const exists = (selector: string, present: boolean, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  exists: present,
  ...withEvents(events),
  message,
});
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  tolerance: 1e-9,
  message,
});
const value = (name: string, expected: unknown, message: string, events: PageEvent[]) => ({
  type: "value" as const,
  name,
  expected,
  events,
  message,
});
const chart = (
  predicate: "chartShows" | "chartSeries",
  args: unknown[],
  message: string,
  events?: PageEvent[],
) => ({
  type: "helperCalls" as const,
  helper: "hoist/chart" as const,
  predicate,
  args,
  ...withEvents(events),
  message,
});
const lacks = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "lacks" as const,
  construct: { is: "methodCall" as const, name },
  file: "state.js",
  message,
});
const stored = (expected: unknown, message: string, events: PageEvent[]) => ({
  type: "storage" as const,
  key: STORAGE_KEY,
  json: true,
  equals: expected,
  events,
  message,
});

const bookClub = {
  description: "Book club",
  cents: 1800,
  date: "2026-03-30",
  type: "expense",
  category: "fun",
};
const stateOf = (transactions: unknown[], extra: Record<string, string> = {}) => ({
  transactions,
  month: "all",
  search: "",
  typeFilter: "all",
  chartView: "categories",
  ...extra,
});

export default defineProject({
  slug: "budget-dashboard",
  track: "capstones",
  title: "Budget dashboard",
  pitch:
    "Build a personal budget dashboard from a list of requirements. Income and spending go in through a validated form and come out as a table, monthly totals, budgets that turn red when you overspend, a savings rate, a chart of spending by category and a line of your balance over time. Search, undo, saving between visits and a JSON export finish it off. Every milestone says what the app must do and how it will be checked; how you write it is up to you.",
  minutes: 240,
  access: "pro",
  kind: "capstone",
  concepts: [
    "modules",
    "pure-functions",
    "immutability",
    "intl",
    "reduce",
    "forms-and-validation",
    "event-delegation",
    "local-storage",
    "json",
    "charts",
  ],
  prerequisites: [
    "functions/pure-functions",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/sorting-and-searching",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/map-and-set",
    "arrays-and-objects/json",
    "the-dom/forms-and-validation",
    "the-dom/bubbling-and-delegation",
    "the-dom/rendering-from-state",
    "the-dom/local-storage",
    "objects-and-classes/immutability",
    "modern-javascript/optional-chaining-and-nullish",
    "modern-javascript/dates-numbers-intl",
    "modern-javascript/structuring-programs",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: ["hoist/chart"],
  storage: { [STORAGE_KEY]: JSON.stringify(SAVED) },
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "the-brief",
      title: "The brief",
      summary: "How a capstone works, and what this dashboard must do.",
      kind: "intro",
      body: mdx("steps/01-the-brief.mdx"),
    },
    {
      id: "the-finished-dashboard",
      title: "The finished dashboard",
      summary: "Try the finished dashboard and read the scaffold.",
      kind: "concept",
      body: mdx("steps/02-the-finished-dashboard.mdx"),
      example: { files: files("solution"), mode: "dom", entry: "index.html" },
    },
    {
      id: "list-transactions",
      title: "Milestone 1: List transactions",
      summary: "Show every transaction, newest first, in dollars and readable dates.",
      kind: "practice",
      body: mdx("steps/03-list-transactions.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "newest-first",
          text: "The table shows one row per transaction, newest first, with `date`, `description`, `category` and `amount` cells and the transaction's id in `data-id`.",
          checks: [
            call(
              "newestFirst",
              [
                [
                  { id: 1, date: "2026-01-05" },
                  { id: 2, date: "2026-02-01" },
                  { id: 3, date: "2026-01-05" },
                ],
              ],
              [
                { id: 2, date: "2026-02-01" },
                { id: 3, date: "2026-01-05" },
                { id: 1, date: "2026-01-05" },
              ],
              "`newestFirst` should return the newest date first, and the higher id first when two dates are the same.",
            ),
            count("#transactions tr", 21, "The table should have one row per sample transaction."),
            text(
              row(1, "description"),
              "Museum trip",
              "The first row should be the newest transaction.",
            ),
            text(
              row(21, "description"),
              "Salary",
              "The last row should be the oldest transaction.",
            ),
            text(row(1, "category"), "fun", "Each row should show its category in its own cell."),
            {
              type: "dom",
              selector: row(1),
              attribute: { name: "data-id", value: "21" },
              message: "Each row should carry its transaction's id in a `data-id` attribute.",
            },
          ],
          hints: [
            "Sort a copy of the list in `state.js`, then let a render function build one row per transaction and `draw` call both.",
            "ISO dates such as `2026-03-28` sort correctly as text, so `localeCompare` can order them. A compare function can fall back to a second rule with `||` when the first gives 0. See the [sorting and searching](/lessons/arrays-and-objects/sorting-and-searching) lesson.",
            "Design: keep `newestFirst` pure (it copies, sorts and returns), keep the DOM work in `render.js`, and let `draw` be the only place that connects the two.",
          ],
        },
        {
          id: "money-and-dates",
          text: "Amounts show in US dollars with a sign (`+$3,200.00` for income, `-$25.00` for an expense) and dates as `Mar 28, 2026`. Each row has the class `income` or `expense`.",
          checks: [
            call(
              "formatMoney",
              [320000],
              "$3,200.00",
              "`formatMoney(320000)` should show the cents as dollars, with a thousands comma.",
            ),
            call("formatMoney", [5], "$0.05", "`formatMoney(5)` should show five cents."),
            call(
              "formatDate",
              ["2026-01-02"],
              "Jan 2, 2026",
              '`formatDate("2026-01-02")` should give the short month, the day and the year.',
            ),
            call(
              "formatDate",
              ["2026-03-01"],
              "Mar 1, 2026",
              "`formatDate` should give the same day in every time zone, so the first of a month stays in that month.",
            ),
            text(row(1, "date"), "Mar 28, 2026", "The date cells should show readable US dates."),
            text(
              row(1, "amount"),
              "-$25.00",
              "An expense should show a minus sign before its dollar amount.",
            ),
            text(
              row(7, "amount"),
              "+$3,200.00",
              "Income should show a plus sign before its dollar amount.",
            ),
            {
              type: "dom",
              selector: row(7),
              class: "income",
              message: "An income row should have the class `income`.",
            },
            {
              type: "dom",
              selector: row(1),
              class: "expense",
              message: "An expense row should have the class `expense`.",
            },
          ],
          hints: [
            "Make the two formatters once, at the top of `format.js`, and call them from the render code.",
            '`Intl.NumberFormat` with `style: "currency"` writes dollars; `Intl.DateTimeFormat` with `timeZone: "UTC"` keeps a date written as `2026-03-01` on the 1st. Amounts are in cents. See the [dates, numbers and Intl](/lessons/modern-javascript/dates-numbers-intl) lesson.',
            "Design: the formatters only turn numbers and dates into text; the sign and the class depend on the transaction's `type`, so they belong in the render code.",
          ],
        },
      ],
      filesAfter: files("after/list-transactions"),
    },
    {
      id: "add-transactions",
      title: "Milestone 2: Add transactions",
      summary: "Add income and expenses from the form, and refuse bad input.",
      kind: "practice",
      body: mdx("steps/04-add-transactions.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "refuse-bad-input",
          text: '`validateTransaction` returns the first problem as a message (or `""`), and submitting a bad transaction adds nothing and shows that message in `#message`.',
          checks: [
            call(
              "validateTransaction",
              [{ ...bookClub, description: "   " }],
              "Enter a description.",
              "A description of only spaces should give the description message.",
            ),
            call(
              "validateTransaction",
              [{ ...bookClub, cents: 0 }],
              "Enter an amount above 0.",
              "An amount of 0 should give the amount message.",
            ),
            call(
              "validateTransaction",
              [{ ...bookClub, date: "" }],
              "Choose a date.",
              "A missing date should give the date message.",
            ),
            call(
              "validateTransaction",
              [{ ...bookClub, type: "income" }],
              "Choose a category that matches the type.",
              "Income in a spending category (or the other way round) should give the category message.",
            ),
            call(
              "validateTransaction",
              [{ ...bookClub, description: "", cents: -5 }],
              "Enter a description.",
              "With several problems, only the first one in the list should be reported.",
            ),
            call("validateTransaction", [bookClub], "", 'A good transaction should give `""`.'),
            text(
              "#message",
              "Enter an amount above 0.",
              "Submitting an amount that is not a number should show the amount message.",
              add("Book club", "abc", "2026-03-30", "expense", "fun"),
            ),
            count(
              "#transactions tr",
              21,
              "A transaction with a problem should not be added.",
              add("Book club", "abc", "2026-03-30", "expense", "fun"),
            ),
            text(
              "#message",
              "Choose a category that matches the type.",
              "Submitting income in the food category should show the category message.",
              add("Refund", "20", "2026-03-30", "income", "food"),
            ),
          ],
          hints: [
            "Check the fields one at a time, in the order of the requirements, and return as soon as one fails.",
            '`Number("abc")` is `NaN`, and every comparison with `NaN` is false, so `!(cents > 0)` is true for `NaN`, 0 and negative amounts. See the [forms and validation](/lessons/the-dom/forms-and-validation) lesson.',
            "Design: keep the rules in one pure function that returns a message, so the submit listener only builds an object, asks for the problem, and either shows it or adds the transaction.",
          ],
        },
        {
          id: "add-on-submit",
          text: "Submitting a good transaction adds it to the state with the next id (`addTransaction`) and shows it in the table; the message clears.",
          checks: [
            call(
              "nextId",
              [[{ id: 4 }, { id: 9 }, { id: 2 }]],
              10,
              "`nextId` should return one more than the largest id, wherever it sits.",
            ),
            call("nextId", [[]], 1, "For an empty list, `nextId` should return 1."),
            call(
              "addTransaction",
              [stateOf(byId(1, 2), { month: "2026-01" }), bookClub],
              stateOf([...byId(1, 2), { ...bookClub, id: 3 }], { month: "2026-01" }),
              "`addTransaction` should return a state with the transaction, given the next id, at the end of the list, and every other part of the state kept.",
            ),
            count(
              "#transactions tr",
              22,
              "Submitting a good transaction should add one row.",
              addBookClub,
            ),
            text(
              row(1, "description"),
              "Book club",
              "The new transaction is the newest, so it should be the first row.",
              addBookClub,
            ),
            text(
              row(1, "amount"),
              "-$18.00",
              "The new row should show the typed amount as dollars, with its sign.",
              addBookClub,
            ),
            text(
              row(1, "amount"),
              "+$450.00",
              "Income added through the form should show with a plus sign.",
              add("Tutoring", "450", "2026-03-31", "income", "freelance"),
            ),
            text("#message", "", "Once a good transaction is added, the message should clear.", [
              ...add("", "18", "2026-03-30", "expense", "fun"),
              ...addBookClub,
            ]),
          ],
          hints: [
            "The submit listener stops the reload, builds a transaction object from the five fields, validates it, and passes the new state to `update`.",
            "`event.preventDefault()` keeps the page from reloading. Multiplying a decimal by 100 can leave a tiny fraction, so round the cents. See the [destructuring and spread](/lessons/arrays-and-objects/destructuring-and-spread) lesson for copying the state.",
            "Design: `addTransaction` never touches the page and never changes the state it gets; it returns a new one. The listener is the only code that reads the form.",
          ],
        },
      ],
      filesAfter: files("after/add-transactions"),
    },
    {
      id: "delete-and-undo",
      title: "Milestone 3: Delete and undo",
      summary: "Delete by id, and undo changes because no state is ever changed in place.",
      kind: "practice",
      body: mdx("steps/05-delete-and-undo.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "delete-by-id",
          text: "Every row has a `.delete` button that removes that transaction, found by its id (`removeTransaction`).",
          checks: [
            call(
              "removeTransaction",
              [stateOf(byId(1, 2, 3), { search: "rent" }), 2],
              stateOf(byId(1, 3), { search: "rent" }),
              "`removeTransaction` should return a state without the transaction that has the id, and every other part of the state kept.",
            ),
            call(
              "removeTransaction",
              [stateOf(byId(1)), 7],
              stateOf(byId(1)),
              "An id that is not in the list should leave the list as it is.",
            ),
            count("#transactions tr", 20, "Clicking Delete should remove one row.", [remove(1)]),
            text(
              row(1, "description"),
              "Groceries",
              "Deleting the first row should leave the next newest transaction at the top.",
              [remove(1)],
            ),
            exists(
              '#transactions tr[data-id="19"]',
              false,
              "Deleting the third row should delete the transaction with that row's id: compare ids as numbers.",
              [remove(3)],
            ),
          ],
          hints: [
            "One click listener on the table can handle every Delete button. Find the clicked button's row and read its id.",
            '`closest("tr")` finds the row around a button, and `dataset.id` is always text, while the ids in the state are numbers. See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.',
            "Design: the listener only works out which id was clicked; the pure `removeTransaction` decides what the new list is.",
          ],
        },
        {
          id: "undo",
          text: "`#undo` takes back the last add or delete, as many times as there are changes, and is disabled when there is nothing to undo. `state.js` never calls `push` or `splice`.",
          checks: [
            exists(
              "#undo[disabled]",
              true,
              "Before any change, the Undo button should be disabled.",
            ),
            exists(
              "#undo[disabled]",
              false,
              "After a change, the Undo button should be enabled.",
              addBookClub,
            ),
            count("#transactions tr", 21, "Undo after a delete should bring the row back.", [
              remove(1),
              undo,
            ]),
            text(
              row(1, "description"),
              "Museum trip",
              "Undo after a delete should bring back the deleted transaction itself.",
              [remove(1), undo],
            ),
            count(
              "#transactions tr",
              21,
              "Undo after an add should leave the list as it was. If the added row is still there, the old list was changed instead of copied.",
              [...addBookClub, undo],
            ),
            text(
              row(1, "description"),
              "Museum trip",
              "Undo should take back one change at a time: after an add and two deletes, one Undo brings back only the second deleted transaction.",
              [...addBookClub, remove(1), remove(1), undo],
            ),
            text(
              row(1, "description"),
              "Book club",
              "A second Undo should bring back the first deleted transaction too.",
              [...addBookClub, remove(1), remove(1), undo, undo],
            ),
            exists(
              "#undo[disabled]",
              true,
              "Once every change is undone, the Undo button should be disabled again.",
              [...addBookClub, undo],
            ),
            lacks(
              "push",
              "`state.js` should build new arrays (with spread, `filter` or `map`) instead of calling `push`.",
            ),
            lacks(
              "splice",
              "`state.js` should build new arrays (with `filter`) instead of cutting the old one with `splice`.",
            ),
          ],
          hints: [
            "Keep a list of earlier transaction lists in `main.js`. Before an add or a delete, remember the current list; Undo takes the last one back off.",
            "If `addTransaction` or `removeTransaction` changed the old array, the list you remembered would change with it, and Undo would have nothing to go back to. Spread and `filter` always make new arrays. See the [immutability and copying](/lessons/objects-and-classes/immutability) lesson.",
            "Design: route the two changes that Undo covers through one function (for example `commit(next)`) that remembers the old list and then calls `update`; view changes such as a month or a search go straight to `update`.",
          ],
        },
      ],
      filesAfter: files("after/delete-and-undo"),
    },
    {
      id: "category-chart",
      title: "Milestone 4: Spending by category",
      summary: "Total each category with reduce and chart it.",
      kind: "practice",
      body: mdx("steps/06-category-chart.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "category-totals-chart",
          text: "`categoryTotals` adds up spending per category with `reduce`, and the page draws it as a bar chart in dollars titled `Spending by category`.",
          checks: [
            call(
              "categoryTotals",
              [MARCH],
              categoryTotals(MARCH),
              "`categoryTotals` should add up the cents of each spending category and leave income out.",
            ),
            call("categoryTotals", [[]], {}, "No transactions should give an empty object."),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "reduce" },
              file: "state.js",
              within: "categoryTotals",
              message: "`categoryTotals` should add up the list with `reduce`.",
            },
            chart("chartSeries", ["bar"], "When the page opens, it should show a bar chart."),
            chart(
              "chartShows",
              [null, { title: "Spending by category" }],
              "The bar chart should have the title `Spending by category`.",
            ),
            chart(
              "chartShows",
              [toDollars(categoryTotals(SAMPLE)), { title: "Spending by category" }],
              "The chart's data should be an object of category to total spending, in dollars (cents divided by 100).",
            ),
          ],
          hints: [
            "Start `reduce` with an empty object and add each spending transaction's cents to its category's property.",
            "The first time a category appears, its total is `undefined`; `?? 0` starts it at 0. `bar(data, options)` from hoist/chart takes an object of label to number. See the [reduce](/lessons/arrays-and-objects/reduce) lesson.",
            "Design: keep the totals in cents (whole numbers add up exactly) and turn them into dollars only for the chart, in a small pure helper such as `toDollars`.",
          ],
        },
      ],
      filesAfter: files("after/category-chart"),
    },
    {
      id: "monthly-view",
      title: "Milestone 5: Monthly view",
      summary: "Build the month menu from the data and show one month at a time.",
      kind: "practice",
      body: mdx("steps/07-monthly-view.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "month-menu",
          text: "`#month` lists `All months` and then every month in the data, oldest first, as `February 2026`; a new month appears as soon as it has a transaction.",
          checks: [
            call(
              "monthsIn",
              [byId(15, 3, 9, 1)],
              ["2026-01", "2026-02", "2026-03"],
              "`monthsIn` should list each month once, oldest first.",
            ),
            call(
              "formatMonth",
              ["2026-02"],
              "February 2026",
              '`formatMonth("2026-02")` should give the full month name and the year.',
            ),
            count(
              "#month option",
              4,
              "The menu should have All months and the three sample months.",
            ),
            text(
              "#month option:nth-child(3)",
              "February 2026",
              "The months should be listed oldest first, with readable names.",
            ),
            {
              type: "dom",
              selector: "#month option:nth-child(1)",
              attribute: { name: "value", value: "all" },
              message: "All months should stay the first option, with the value `all`.",
            },
            text(
              '#month option[value="2026-04"]',
              "April 2026",
              "Adding a transaction in a new month should add that month to the menu.",
              add("Train ticket", "12", "2026-04-02", "expense", "transport"),
            ),
          ],
          hints: [
            "Collect the `YYYY-MM` part of every date, remove repeats, sort, and rebuild the menu's options in `draw`.",
            'A `Set` keeps one copy of each value. `Intl.DateTimeFormat` with `month: "long"` writes the month name. See the [Map and Set](/lessons/arrays-and-objects/map-and-set) lesson.',
            "Design: the menu is drawn from the state like everything else, so rebuilding it must also select `state.month` again.",
          ],
        },
        {
          id: "month-filter",
          text: "Choosing a month sets `state.month` and shows only that month's transactions; choosing All months shows them all again.",
          checks: [
            call(
              "inMonth",
              [SAMPLE, "2026-03"],
              MARCH,
              "`inMonth` should keep only the transactions of the chosen month.",
            ),
            call(
              "inMonth",
              [byId(1, 8), "all"],
              byId(1, 8),
              'With `"all"`, `inMonth` should keep every transaction.',
            ),
            value("state.month", "2026-02", "Choosing a month should store it in `state.month`.", [
              month("2026-02"),
            ]),
            count("#transactions tr", 7, "February should show its seven transactions.", [
              month("2026-02"),
            ]),
            text(
              row(1, "description"),
              "Train tickets",
              "The month's newest transaction should come first.",
              [month("2026-02")],
            ),
            count("#transactions tr", 21, "All months should show every transaction again.", [
              month("2026-02"),
              month("all"),
            ]),
            {
              type: "dom",
              selector: "#month",
              attribute: { name: "value", value: "2026-02" },
              events: [month("2026-02"), ...add("Bakery", "6", "2026-02-20", "expense", "food")],
              message: "After adding a transaction, the menu should still show the chosen month.",
            },
            chart(
              "chartShows",
              [toDollars(categoryTotals(MARCH)), { title: "Spending by category" }],
              "The chart should follow the month: after choosing March it should show March's spending by category.",
              [month("2026-03")],
            ),
          ],
          hints: [
            "One `change` listener copies the state with the new month; `draw` filters before it renders.",
            'Dates written as `"2026-02-08"` start with their month, so `startsWith` tests the month. `{ ...state, month }` copies the state with one property changed. See the [rendering from state](/lessons/the-dom/rendering-from-state) lesson.',
            "Design: keep one list of the transactions in view (`shown`) at the top of `draw`, and build everything else from it.",
          ],
        },
      ],
      filesAfter: files("after/monthly-view"),
    },
    {
      id: "budgets",
      title: "Milestone 6: Budgets",
      summary: "Compare spending with each budget and highlight overspending.",
      kind: "practice",
      body: mdx("steps/08-budgets.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "budget-list",
          text: "`#budgets` shows one item per budget category, such as `food: $421.60 of $400.00`, with the class `over` when spending is above the budget for the months in view.",
          checks: [
            call(
              "budgetRows",
              [{ food: 42160, transport: 14800 }, BUDGETS, 1],
              budgetRows({ food: 42160, transport: 14800 }, 1),
              "`budgetRows` should give one row per budget category, in the order of `budgets`, with 0 spent for categories that have no spending.",
            ),
            call(
              "budgetRows",
              [{ housing: 360000 }, { housing: 120000 }, 3],
              [{ category: "housing", spent: 360000, budget: 360000, over: false }],
              "With `months` of 3, the budget should be three months' worth, and spending exactly the budget is not over it.",
            ),
            count("#budgets li", 5, "The budget list should have one item per budget category."),
            text(
              '#budgets [data-category="food"]',
              "food: $710.25 of $1,200.00",
              "With All months, each item should compare the spending with the monthly budget times the number of months.",
            ),
            count("#budgets li.over", 0, "Over all three months, no category is over budget."),
            text(
              '#budgets [data-category="food"]',
              "food: $421.60 of $400.00",
              "In March, the food item should compare March's spending with one month's budget.",
              [month("2026-03")],
            ),
            {
              type: "dom",
              selector: '#budgets [data-category="food"]',
              class: "over",
              events: [month("2026-03")],
              message: "A category that spent more than its budget should have the class `over`.",
            },
            count(
              "#budgets li.over",
              2,
              "In March, exactly the two overspent categories should be highlighted (spending equal to the budget is fine).",
              [month("2026-03")],
            ),
          ],
          hints: [
            "Turn the `BUDGETS` object into a list of rows, one per category, and work out each row's spending, budget and whether it is over.",
            "`Object.entries` gives `[key, value]` pairs in the object's order, and `totals[category] ?? 0` covers a category with no spending. See the [objects](/lessons/arrays-and-objects/objects) lesson.",
            "Design: `budgetRows` takes totals that are already filtered by month, so it never needs to know about months beyond the multiplier; `draw` decides that number.",
          ],
        },
      ],
      filesAfter: files("after/budgets"),
    },
    {
      id: "savings-and-balance",
      title: "Milestone 7: Savings and balance",
      summary: "Show income, spending and the savings rate, and chart the running balance.",
      kind: "practice",
      body: mdx("steps/09-savings-and-balance.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "savings-rate",
          text: "`#income`, `#spending` and `#savings-rate` show the totals and the savings rate (such as `43%`) of the month in view.",
          checks: [
            call(
              "totalsByType",
              [MARCH],
              { income: 320000, spending: 183360 },
              "`totalsByType` should add up the cents of income and of spending separately.",
            ),
            call(
              "savingsRate",
              [320000, 183360],
              43,
              "`savingsRate` should give the share of income not spent, as a whole percentage.",
            ),
            call("savingsRate", [0, 500], 0, "With no income, the savings rate should be 0."),
            call(
              "savingsRate",
              [100000, 125000],
              -25,
              "Spending more than the income should give a negative savings rate.",
            ),
            text("#income", "$10,050.00", "`#income` should show the income in view, in dollars."),
            text(
              "#spending",
              "$4,897.95",
              "`#spending` should show the spending in view, in dollars.",
            ),
            text("#savings-rate", "51%", "`#savings-rate` should show the rate with a % sign."),
            text("#savings-rate", "43%", "The savings rate should follow the chosen month.", [
              month("2026-03"),
            ]),
          ],
          hints: [
            "Add up the two types in one pass over the shown transactions, then work out the rate from the two sums.",
            "`Math.round` turns 42.7 into 43. Check for zero income before dividing, or the rate would be `NaN` or `Infinity`. See the [numbers](/lessons/first-steps/numbers) lesson.",
            "Design: two small pure functions (`totalsByType`, `savingsRate`) are easier to check than one that also writes text; `draw` formats and shows their results.",
          ],
        },
        {
          id: "balance-chart",
          text: "The page opens on the Balance view: a line chart titled `Balance` of the running balance in dollars, one point per transaction, oldest first. `#chart-view` switches views through `state.chartView`.",
          checks: [
            call(
              "runningBalance",
              [byId(3, 1, 2)],
              [
                { label: "2026-01-02", value: 3200 },
                { label: "2026-01-03", value: 2000 },
                { label: "2026-01-06", value: 1915.5 },
              ],
              "`runningBalance` should sort oldest first and give the balance in dollars after each transaction: income adds, spending subtracts.",
            ),
            chart("chartSeries", ["line"], "When the page opens, it should show a line chart."),
            chart(
              "chartShows",
              [null, { title: "Balance" }],
              "The line chart should have the title `Balance`.",
            ),
            chart(
              "chartShows",
              [runningBalance(SAMPLE)],
              "The line chart's data should be one `{ label, value }` point per transaction: the date and the balance after it, in dollars.",
            ),
            {
              type: "dom",
              selector: "#chart-view",
              attribute: { name: "value", value: "balance" },
              message: "When the page opens, the view menu should show the Balance view.",
            },
            value(
              "state.chartView",
              "categories",
              "Choosing Spending by category should store `categories` in `state.chartView`.",
              [pick("#chart-view", "categories")],
            ),
            chart(
              "chartShows",
              [toDollars(categoryTotals(SAMPLE)), { title: "Spending by category" }],
              "Choosing Spending by category should draw the bar chart of spending by category again.",
              [pick("#chart-view", "categories")],
            ),
          ],
          hints: [
            "Sort a copy oldest first, then walk through it keeping a running total, and record a point after each transaction.",
            "A `let` outside `map` can carry the running total from one call of the callback to the next. `line(points, options)` takes an array of `{ label, value }`. See the [map, filter and find](/lessons/arrays-and-objects/map-filter-find) lesson.",
            "Design: the chart view is state like the month, so `draw` both chooses the chart from `state.chartView` and sets the menu to match it.",
          ],
        },
      ],
      filesAfter: files("after/savings-and-balance"),
    },
    {
      id: "search-and-filter",
      title: "Milestone 8: Search and filter",
      summary: "Narrow the table by description and by type.",
      kind: "practice",
      body: mdx("steps/10-search-and-filter.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "search-table",
          text: "Typing in `#search` (stored in `state.search`) and choosing in `#type-filter` narrow the table, ignoring capitals; `#empty` shows when nothing matches. The totals are not affected.",
          checks: [
            call(
              "filterTransactions",
              [SAMPLE, "  GROC ", "all"],
              byId(3, 7, 10, 17, 20),
              "`filterTransactions` should keep the descriptions that contain the search, ignoring capitals and spaces at the ends.",
            ),
            call(
              "filterTransactions",
              [SAMPLE, "", "income"],
              byId(1, 8, 11, 15),
              'With an empty search and `"income"`, only income should be kept.',
            ),
            call(
              "filterTransactions",
              [SAMPLE, "salary", "expense"],
              [],
              "The search and the type should both have to match.",
            ),
            value(
              "state.search",
              "groc",
              "Typing in the search box should store the text in `state.search`.",
              [search("groc")],
            ),
            count("#transactions tr", 5, "Searching for groc should show the five grocery rows.", [
              search("groc"),
            ]),
            count(
              "#transactions tr",
              2,
              "Search, type and month should work together: February income is two rows.",
              [month("2026-02"), pick("#type-filter", "income")],
            ),
            exists("#empty[hidden]", true, "While rows are shown, `#empty` should stay hidden."),
            exists("#empty:not([hidden])", true, "When nothing matches, `#empty` should show.", [
              search("zzz"),
            ]),
            text(
              "#spending",
              "$4,897.95",
              "Searching should narrow the table only: the totals should still cover the whole month in view.",
              [search("groc")],
            ),
          ],
          hints: [
            "Filter the month's transactions once more, just before they are rendered into the table, and leave the totals working from the month's list.",
            "`includes` tests whether one text contains another; compare both in lower case. Set `hidden` on `#empty` to show or hide it. See the [map, filter and find](/lessons/arrays-and-objects/map-filter-find) lesson.",
            "Design: `draw` now has two lists: the month's transactions for totals, budgets and charts, and the searched list for the table.",
          ],
        },
      ],
      filesAfter: files("after/search-and-filter"),
    },
    {
      id: "save-and-restore",
      title: "Milestone 9: Save and restore",
      summary: "Keep the transactions in localStorage between visits.",
      kind: "practice",
      body: mdx("steps/11-save-and-restore.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "persist",
          text: "Every add, delete and undo saves the list as JSON under `hoist-budget`, and the page opens on the saved list (here, an earlier visit saved an April salary).",
          checks: [
            call(
              "loadTransactions",
              [],
              SAVED,
              "`loadTransactions()` should read back the list an earlier visit saved.",
            ),
            count(
              "#transactions tr",
              22,
              "When the page opens, it should show the saved list instead of the sample.",
            ),
            exists(
              '#month option[value="2026-04"]',
              true,
              "The month menu should come from the saved list, so April should be in it.",
            ),
            {
              type: "storage",
              key: STORAGE_KEY,
              json: true,
              contains: { description: "Book club", cents: 1800 },
              events: addBookClub,
              message: "Adding a transaction should save the list, new transaction included.",
            },
            stored(SAMPLE, "Deleting a transaction should save the list without it.", [remove(1)]),
            stored(SAVED, "Undo should save the list it brings back.", [remove(1), undo]),
          ],
          hints: [
            "Save in the one place where adds, deletes and undos all pass, and load in `start`.",
            "`localStorage` keeps text, so `JSON.stringify` on the way in and `JSON.parse` on the way out. `getItem` gives `null` for a key that was never saved. See the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "Design: save only the transactions, not the month or the search, so a new visit starts on All months with the data the person entered.",
          ],
        },
      ],
      filesAfter: files("after/save-and-restore"),
    },
    {
      id: "export-summary",
      title: "Milestone 10: Export a summary",
      summary: "Build a summary object and show it as JSON in a text box.",
      kind: "practice",
      body: mdx("steps/12-export-summary.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "export-json",
          text: "`buildSummary(transactions, budgets, month)` returns the summary object, and `#export` puts it in `#export-output` as JSON indented by 2 spaces.",
          checks: [
            call(
              "buildSummary",
              [SAMPLE, BUDGETS, "2026-03"],
              summary(SAMPLE, "2026-03"),
              "`buildSummary` for March should give the month, income, spending and savings rate, spending per budget category in dollars, and the categories over budget.",
            ),
            call(
              "buildSummary",
              [SAMPLE, BUDGETS, "all"],
              summary(SAMPLE, "all"),
              "For All months, the budgets should cover every month in the data.",
            ),
            {
              type: "dom",
              selector: "#export-output",
              prop: { name: "value", equals: JSON.stringify(summary(SAVED, "2026-03"), null, 2) },
              events: [month("2026-03"), click("#export")],
              message:
                "After choosing March and pressing Export summary, the text box should hold March's summary as JSON, indented by 2 spaces, with the keys in the order of the requirements.",
            },
            {
              type: "dom",
              selector: "#export-output",
              prop: { name: "value", equals: JSON.stringify(summary(SAVED, "all"), null, 2) },
              events: [click("#export")],
              message:
                "With All months chosen, the export should cover every saved transaction, April included.",
            },
          ],
          hints: [
            "Reuse the functions you already have: the month's list, the two totals, the savings rate and the budget rows give every field.",
            "`JSON.stringify(value, null, 2)` writes JSON with two-space indents, and keys come out in the order the object was built. A textarea shows text through its `value`. See the [JSON](/lessons/arrays-and-objects/json) lesson.",
            "Design: a summary built from pure functions is plain data, so the same object could later be saved, sent or compared; the button only turns it into text.",
          ],
        },
      ],
      filesAfter: files("solution"),
    },
    {
      id: "what-you-built",
      title: "What you built",
      summary: "Look back at the design, and ideas for taking it further.",
      kind: "recap",
      body: mdx("steps/13-what-you-built.mdx"),
    },
  ],
  extensions: [
    "Let people edit a budget: show each budget as a number input next to its category, keep the budgets in the state and in storage, and redraw the list and the export as they change.",
    "Add a Redo button that steps forward again after an Undo. Because every state is a new object, a second list of lists that Undo fills is all it needs.",
    "Import transactions: paste JSON into a text box, check every item with validateTransaction, and add only the good ones, listing the problems of the rest.",
  ],
});
