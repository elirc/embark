// state.js: pure functions. Each one takes data and returns new data, never changing its input.

export function createState(expenses) {
  return { expenses: expenses, month: "all", sort: "date" };
}

export function nextId(expenses) {
  return Math.max(0, ...expenses.map((expense) => expense.id)) + 1;
}

export function addExpense(state, expense) {
  const added = { ...expense, id: nextId(state.expenses) };
  return { ...state, expenses: [...state.expenses, added] };
}

export function removeExpense(state, id) {
  return { ...state, expenses: state.expenses.filter((expense) => expense.id !== id) };
}

export function visibleExpenses(state) {
  const inMonth =
    state.month === "all"
      ? state.expenses
      : state.expenses.filter((expense) => expense.date.startsWith(state.month));
  if (state.sort === "amount") {
    return [...inMonth].sort((a, b) => b.cents - a.cents);
  }
  return [...inMonth].sort((a, b) => a.date.localeCompare(b.date));
}

export function categoryTotals(expenses) {
  const totals = {};
  for (const expense of expenses) {
    totals[expense.category] = (totals[expense.category] ?? 0) + expense.cents;
  }
  return totals;
}

export function totalCents(expenses) {
  return expenses.reduce((sum, expense) => sum + expense.cents, 0);
}
