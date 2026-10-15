// render.js: draws data into the page. It reads data and changes nothing else.
import { bar, line } from "hoist/chart";
import { formatDate, formatMoney, formatMonth } from "./format.js";

// Milestone 1. One row per transaction, in the order given.
export function renderTransactions(table, transactions) {
}

// Milestone 5. "All months" first, then one option per month; the chosen one stays selected.
export function renderMonthOptions(select, months, chosen) {
}

// Milestone 6. One item per budget row, such as "food: $421.60 of $400.00".
export function renderBudgets(list, rows) {
}

// Milestones 4 and 7. Draws the chart for the chosen view.
export function renderChart(view, dollarsByCategory, balancePoints) {
}
