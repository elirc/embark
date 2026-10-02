// Expense tracker: main.js connects the page to your modules.
// The page is in index.html. Lines 1 and 2 are locked.
import { SAMPLE_EXPENSES } from "./sample.js";
import { createState } from "./state.js";
import { renderExpenses } from "./render.js";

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

// The expenses the page shows. A later step filters and sorts them.
function shownExpenses() {
  return state.expenses;
}

function draw() {
  renderExpenses(table, shownExpenses());
}

function update(next) {
  state = next;
  draw();
}

draw();
