// format.js: turns cents and dates into text people can read.

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const day = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function formatMoney(cents) {
  return money.format(cents / 100);
}

export function formatDate(isoDate) {
  return day.format(new Date(isoDate));
}
