// state.js: pure functions. Each one takes data and returns new data, never changing its input.
import { INCOME_CATEGORIES } from "./data.js";

// The starting state. The checks read these names, so keep them.
export function createState(transactions) {
  return {
    transactions: transactions, // every transaction, in the order it was added
    month: "all", // "all" or one month, such as "2026-02"
    search: "", // what is typed in the search box
    typeFilter: "all", // "all", "income" or "expense"
    chartView: "balance", // "balance" or "categories"
  };
}

// Milestone 1. A copy of the list, newest date first; on the same date, the higher id first.
export function newestFirst(transactions) {
  return [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

// Milestone 2. One more than the largest id in the list, or 1 for an empty list.
export function nextId(transactions) {
  return Math.max(0, ...transactions.map((transaction) => transaction.id)) + 1;
}

// Milestone 2. "" when the transaction can be added; otherwise the first problem, as a message.
export function validateTransaction(transaction) {
  if (transaction.description.trim() === "") {
    return "Enter a description.";
  }
  if (!(transaction.cents > 0)) {
    return "Enter an amount above 0.";
  }
  if (transaction.date === "") {
    return "Choose a date.";
  }
  const incomeCategory = INCOME_CATEGORIES.includes(transaction.category);
  if (incomeCategory !== (transaction.type === "income")) {
    return "Choose a category that matches the type.";
  }
  return "";
}

// Milestone 2. A new state with the transaction, given the next id, at the end of the list.
export function addTransaction(state, transaction) {
  const added = { ...transaction, id: nextId(state.transactions) };
  return { ...state, transactions: [...state.transactions, added] };
}

// Milestone 3. A new state without the transaction that has this id.
export function removeTransaction(state, id) {
  return {
    ...state,
    transactions: state.transactions.filter((transaction) => transaction.id !== id),
  };
}

// Milestone 4. Spending per category in cents, such as { housing: 360000, food: 71025 }.
// Income is not spending, so it is left out.
export function categoryTotals(transactions) {
  return transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((totals, transaction) => {
      const sum = (totals[transaction.category] ?? 0) + transaction.cents;
      return { ...totals, [transaction.category]: sum };
    }, {});
}

// Milestone 4. The same object with every amount turned from cents into dollars.
export function toDollars(totals) {
  return Object.fromEntries(
    Object.entries(totals).map(([category, cents]) => [category, cents / 100]),
  );
}

// Milestone 5. Every month that has a transaction, oldest first: ["2026-01", "2026-02"].
export function monthsIn(transactions) {
  const months = new Set(transactions.map((transaction) => transaction.date.slice(0, 7)));
  return [...months].sort();
}

// Milestone 5. The transactions of one month, or all of them when month is "all".
export function inMonth(transactions, month) {
  if (month === "all") {
    return transactions;
  }
  return transactions.filter((transaction) => transaction.date.startsWith(month));
}

// Milestone 6. One row per budget category, in the order of `budgets`:
// { category, spent, budget, over }. `budget` is the monthly budget times `months`.
export function budgetRows(totals, budgets, months) {
  return Object.entries(budgets).map(([category, monthly]) => {
    const spent = totals[category] ?? 0;
    const budget = monthly * months;
    return { category, spent, budget, over: spent > budget };
  });
}

// Milestone 7. { income, spending }: the cents of each type added up.
export function totalsByType(transactions) {
  let income = 0;
  let spending = 0;
  for (const transaction of transactions) {
    if (transaction.type === "income") {
      income += transaction.cents;
    } else {
      spending += transaction.cents;
    }
  }
  return { income, spending };
}

// Milestone 7. The share of income that was not spent, as a whole percentage; 0 with no income.
export function savingsRate(income, spending) {
  if (income === 0) {
    return 0;
  }
  return Math.round(((income - spending) / income) * 100);
}

// Milestone 7. Oldest first (on the same date, the lower id first), one point per transaction:
// { label: date, value: the balance in dollars after it }.
export function runningBalance(transactions) {
  const ordered = [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  let balance = 0;
  return ordered.map((transaction) => {
    balance += transaction.type === "income" ? transaction.cents : -transaction.cents;
    return { label: transaction.date, value: balance / 100 };
  });
}

// Milestone 8. The transactions whose description contains `search` (ignoring capitals and
// spaces at the ends) and whose type matches `typeFilter` ("all" matches both).
export function filterTransactions(transactions, search, typeFilter) {
  const words = search.trim().toLowerCase();
  return transactions.filter(
    (transaction) =>
      (typeFilter === "all" || transaction.type === typeFilter) &&
      transaction.description.toLowerCase().includes(words),
  );
}

// Milestone 10. A plain object that sums up one month (or "all") for the export.
export function buildSummary(transactions, budgets, month) {
  const shown = inMonth(transactions, month);
  const { income, spending } = totalsByType(shown);
  const months = month === "all" ? monthsIn(transactions).length : 1;
  const rows = budgetRows(categoryTotals(shown), budgets, months);
  return {
    month,
    income: income / 100,
    spending: spending / 100,
    savingsRate: savingsRate(income, spending),
    spendingByCategory: Object.fromEntries(rows.map((row) => [row.category, row.spent / 100])),
    overBudget: rows.filter((row) => row.over).map((row) => row.category),
  };
}
