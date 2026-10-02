// render.js: draws expenses into the page. It reads data and changes nothing else.
import { formatDate, formatMoney } from "./format.js";

function createCell(className, text) {
  const cell = document.createElement("td");
  cell.className = className;
  cell.textContent = text;
  return cell;
}

function createRow(expense) {
  const row = document.createElement("tr");
  row.dataset.id = expense.id;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete";
  remove.textContent = "Delete";
  const actions = document.createElement("td");
  actions.append(remove);
  row.append(
    createCell("date", formatDate(expense.date)),
    createCell("description", expense.description),
    createCell("category", expense.category),
    createCell("amount", formatMoney(expense.cents)),
    actions,
  );
  return row;
}

export function renderExpenses(table, expenses) {
  table.innerHTML = "";
  for (const expense of expenses) {
    table.append(createRow(expense));
  }
}

export function renderTotals(list, totals) {
  list.innerHTML = "";
  for (const [category, cents] of Object.entries(totals)) {
    const item = document.createElement("li");
    item.dataset.category = category;
    item.textContent = `${category}: ${formatMoney(cents)}`;
    list.append(item);
  }
}

export function renderGrandTotal(line, cents) {
  line.textContent = `Total: ${formatMoney(cents)}`;
}
