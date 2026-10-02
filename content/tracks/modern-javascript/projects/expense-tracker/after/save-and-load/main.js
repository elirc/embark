// Expense tracker: main.js connects the page to your modules.
// The page is in index.html. Lines 1 and 2 are locked.
import { SAMPLE_EXPENSES } from "./sample.js";
import {
  addExpense,
  categoryTotals,
  createState,
  removeExpense,
  totalCents,
  visibleExpenses,
} from "./state.js";
import { loadExpenses, saveExpenses, StorageError } from "./storage.js";
import { renderExpenses, renderGrandTotal, renderTotals } from "./render.js";

const form = document.querySelector("#expense-form");
const descriptionBox = document.querySelector("#description");
const amountBox = document.querySelector("#amount");
const dateBox = document.querySelector("#date");
const categoryBox = document.querySelector("#category");
const message = document.querySelector("#message");
const monthSelect = document.querySelector("#month");
const sortSelect = document.querySelector("#sort");
const table = document.querySelector("#expenses");
const totalsList = document.querySelector("#totals");
const grandTotal = document.querySelector("#grand-total");

// The one place the current state lives. Only update() replaces it.
let state = createState(SAMPLE_EXPENSES);

// The expenses the page shows: this month's, in the chosen order.
function shownExpenses() {
  return visibleExpenses(state);
}

function draw() {
  const shown = shownExpenses();
  renderExpenses(table, shown);
  renderTotals(totalsList, categoryTotals(shown));
  renderGrandTotal(grandTotal, totalCents(shown));
}

function update(next) {
  state = next;
  saveExpenses(state.expenses);
  draw();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const expense = {
    description: descriptionBox.value.trim(),
    cents: Math.round(Number(amountBox.value) * 100),
    date: dateBox.value,
    category: categoryBox.value,
  };
  if (expense.description === "" || !(expense.cents > 0) || expense.date === "") {
    message.textContent = "Type a description, an amount above 0 and a date.";
    return;
  }
  message.textContent = "";
  update(addExpense(state, expense));
});

table.addEventListener("click", (event) => {
  if (!event.target.matches(".delete")) {
    return;
  }
  const row = event.target.closest("tr");
  update(removeExpense(state, Number(row.dataset.id)));
});

monthSelect.addEventListener("change", () => {
  update({ ...state, month: monthSelect.value });
});

sortSelect.addEventListener("change", () => {
  update({ ...state, sort: sortSelect.value });
});

function start() {
  try {
    state = createState(loadExpenses() ?? SAMPLE_EXPENSES);
    message.textContent = "";
  } catch (error) {
    if (!(error instanceof StorageError)) {
      throw error;
    }
    state = createState(SAMPLE_EXPENSES);
    message.textContent = `${error.message} Showing the sample expenses instead.`;
  }
  draw();
}

start();
