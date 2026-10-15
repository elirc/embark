// Budget dashboard: main.js connects the page to your modules.
// Lines 1 and 2 are locked. Everything below is yours to change.
import { BUDGETS, SAMPLE_TRANSACTIONS } from "./data.js";
import {
  addTransaction,
  budgetRows,
  buildSummary,
  categoryTotals,
  createState,
  filterTransactions,
  inMonth,
  monthsIn,
  newestFirst,
  removeTransaction,
  runningBalance,
  savingsRate,
  toDollars,
  totalsByType,
  validateTransaction,
} from "./state.js";
import { formatMoney } from "./format.js";
import { renderBudgets, renderChart, renderMonthOptions, renderTransactions } from "./render.js";
import { loadTransactions, saveTransactions } from "./storage.js";

const form = document.querySelector("#transaction-form");
const descriptionBox = document.querySelector("#description");
const amountBox = document.querySelector("#amount");
const dateBox = document.querySelector("#date");
const typeSelect = document.querySelector("#type");
const categorySelect = document.querySelector("#category");
const message = document.querySelector("#message");
const monthSelect = document.querySelector("#month");
const searchBox = document.querySelector("#search");
const typeFilterSelect = document.querySelector("#type-filter");
const undoButton = document.querySelector("#undo");
const incomeText = document.querySelector("#income");
const spendingText = document.querySelector("#spending");
const savingsText = document.querySelector("#savings-rate");
const table = document.querySelector("#transactions");
const emptyNote = document.querySelector("#empty");
const budgetList = document.querySelector("#budgets");
const exportButton = document.querySelector("#export");
const exportBox = document.querySelector("#export-output");
const chartViewSelect = document.querySelector("#chart-view");

// The one place the current state lives. Only update() replaces it.
let state = createState(SAMPLE_TRANSACTIONS);

// Earlier lists of transactions, newest last, for Undo.
let undoStack = [];

// Draws the whole page from `state`. Called after every change.
function draw() {
  const shown = inMonth(state.transactions, state.month);
  const listed = filterTransactions(shown, state.search, state.typeFilter);
  renderTransactions(table, newestFirst(listed));
  emptyNote.hidden = listed.length > 0;
  undoButton.disabled = undoStack.length === 0;
  renderMonthOptions(monthSelect, monthsIn(state.transactions), state.month);
  const totals = categoryTotals(shown);
  const months = state.month === "all" ? monthsIn(state.transactions).length : 1;
  renderBudgets(budgetList, budgetRows(totals, BUDGETS, months));
  const { income, spending } = totalsByType(shown);
  incomeText.textContent = formatMoney(income);
  spendingText.textContent = formatMoney(spending);
  savingsText.textContent = `${savingsRate(income, spending)}%`;
  chartViewSelect.value = state.chartView;
  renderChart(state.chartView, toDollars(totals), runningBalance(state.transactions));
}

// Replaces the state with `next` and draws again.
function update(next) {
  state = next;
  draw();
}

// A change to the transactions that Undo can take back.
function commit(next) {
  undoStack = [...undoStack, state.transactions];
  saveTransactions(next.transactions);
  update(next);
}

function undo() {
  if (undoStack.length === 0) {
    return;
  }
  const previous = undoStack[undoStack.length - 1];
  undoStack = undoStack.slice(0, -1);
  saveTransactions(previous);
  update({ ...state, transactions: previous });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const transaction = {
    description: descriptionBox.value.trim(),
    cents: Math.round(Number(amountBox.value) * 100),
    date: dateBox.value,
    type: typeSelect.value,
    category: categorySelect.value,
  };
  const problem = validateTransaction(transaction);
  message.textContent = problem;
  if (problem !== "") {
    return;
  }
  form.reset();
  commit(addTransaction(state, transaction));
});

table.addEventListener("click", (event) => {
  const button = event.target.closest(".delete");
  if (button === null) {
    return;
  }
  commit(removeTransaction(state, Number(button.closest("tr").dataset.id)));
});

undoButton.addEventListener("click", undo);

monthSelect.addEventListener("change", () => {
  update({ ...state, month: monthSelect.value });
});

chartViewSelect.addEventListener("change", () => {
  update({ ...state, chartView: chartViewSelect.value });
});

searchBox.addEventListener("input", () => {
  update({ ...state, search: searchBox.value });
});

typeFilterSelect.addEventListener("change", () => {
  update({ ...state, typeFilter: typeFilterSelect.value });
});

exportButton.addEventListener("click", () => {
  const summary = buildSummary(state.transactions, BUDGETS, state.month);
  exportBox.value = JSON.stringify(summary, null, 2);
});

// Runs once when the page opens.
function start() {
  state = createState(loadTransactions() ?? SAMPLE_TRANSACTIONS);
  draw();
}

start();
