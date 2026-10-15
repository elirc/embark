// render.js: draws data into the page. It reads data and changes nothing else.
import { bar, line } from "hoist/chart";
import { formatDate, formatMoney, formatMonth } from "./format.js";

function createCell(className, text) {
  const cell = document.createElement("td");
  cell.className = className;
  cell.textContent = text;
  return cell;
}

// Milestone 1. One row per transaction, in the order given.
export function renderTransactions(table, transactions) {
  table.innerHTML = "";
  for (const transaction of transactions) {
    const row = document.createElement("tr");
    row.dataset.id = transaction.id;
    row.className = transaction.type;
    const sign = transaction.type === "income" ? "+" : "-";
    row.append(
      createCell("date", formatDate(transaction.date)),
      createCell("description", transaction.description),
      createCell("category", transaction.category),
      createCell("amount", sign + formatMoney(transaction.cents)),
    );
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete";
    remove.textContent = "Delete";
    const actions = document.createElement("td");
    actions.append(remove);
    row.append(actions);
    table.append(row);
  }
}

// Milestone 5. "All months" first, then one option per month; the chosen one stays selected.
export function renderMonthOptions(select, months, chosen) {
  select.innerHTML = "";
  for (const value of ["all", ...months]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value === "all" ? "All months" : formatMonth(value);
    select.append(option);
  }
  select.value = chosen;
}

// Milestone 6. One item per budget row, such as "food: $421.60 of $400.00".
export function renderBudgets(list, rows) {
  list.innerHTML = "";
  for (const row of rows) {
    const item = document.createElement("li");
    item.dataset.category = row.category;
    item.classList.toggle("over", row.over);
    item.textContent = `${row.category}: ${formatMoney(row.spent)} of ${formatMoney(row.budget)}`;
    list.append(item);
  }
}

// Milestones 4 and 7. Draws the chart for the chosen view.
export function renderChart(view, dollarsByCategory, balancePoints) {
  if (view === "balance") {
    line(balancePoints, { title: "Balance" });
  } else {
    bar(dollarsByCategory, { title: "Spending by category" });
  }
}
