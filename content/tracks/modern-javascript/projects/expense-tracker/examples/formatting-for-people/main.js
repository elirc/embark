// Create a formatter once, then reuse it for every number.
const euros = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const priceInCents = 123456;

console.log(dollars.format(priceInCents / 100));
console.log(euros.format(priceInCents / 100));
console.log(0.1 + 0.2, (10 + 20) / 100);

// "2026-07-04" is read as midnight in UTC.
const launch = new Date("2026-07-04");
const inUtc = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const inLosAngeles = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "America/Los_Angeles",
});
console.log(inUtc.format(launch));
console.log(inLosAngeles.format(launch));
