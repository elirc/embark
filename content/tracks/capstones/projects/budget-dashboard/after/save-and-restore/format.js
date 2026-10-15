// format.js: turns cents, dates and months into text for people (US English, US dollars).
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const day = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const monthName = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  timeZone: "UTC",
});

// formatMoney(320000) -> "$3,200.00"
export function formatMoney(cents) {
  return money.format(cents / 100);
}

// formatDate("2026-01-02") -> "Jan 2, 2026", the same day wherever the computer is
export function formatDate(isoDate) {
  return day.format(new Date(isoDate));
}

// formatMonth("2026-02") -> "February 2026"
export function formatMonth(month) {
  return monthName.format(new Date(`${month}-01`));
}
