// format.js: helpers that turn numbers into text for the report.

export function formatMoney(amount) {
  return "$" + amount.toFixed(2);
}
