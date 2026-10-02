// logic.js: pure calculations. No printing, no changes to state.
export function pagesRead(list) {
  return list.filter((b) => b.read).reduce((sum, b) => sum + b.pages, 0);
}
