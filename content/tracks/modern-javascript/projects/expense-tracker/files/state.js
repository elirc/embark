// state.js: pure functions. Each one takes data and returns new data, never changing its input.

export function createState(expenses) {
  return { expenses: expenses, month: "all", sort: "date" };
}
