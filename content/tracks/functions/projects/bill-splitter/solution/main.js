// Bill splitter: dinner at the noodle bar
// Write small functions, then use them to fill in the card.
import { render } from "hoist/card";

// The bill. These lines are locked.
const noodles = 13.5;
const dumplings = 8;
const greens = 6.5;
const tea = 4;
const people = 4;
const taxPercent = 10;

// Your functions go here.
function subtotal() {
  return noodles + dumplings + greens + tea;
}

function addTax(amount) {
  return amount + (amount * taxPercent) / 100;
}

function addTip(amount, percent) {
  return amount + (amount * percent) / 100;
}

function splitBetween(total, count) {
  return total / count;
}

function formatMoney(amount) {
  return "$" + amount.toFixed(2);
}

function shareFor(count, percent = 15) {
  const total = addTip(addTax(subtotal()), percent);
  return formatMoney(splitBetween(total, count));
}

// The amounts. Each starts as a question mark until a function works it out.
const food = subtotal();
const withTax = addTax(food);
const withTip = addTip(withTax, 15);
const each = splitBetween(withTip, people);

// The rows of the card. To start, each row shows its amount as it is.
const foodRow = formatMoney(food);
const withTaxRow = formatMoney(withTax);
const withTipRow = formatMoney(withTip);
const eachRow = formatMoney(each);
const bigTipRow = shareFor(people, 20);

// Show the card. You do not need to change these lines.
render({
  title: "Dinner at the noodle bar",
  food: foodRow,
  withTax: withTaxRow,
  withTip: withTipRow,
  people: people,
  each: eachRow,
  eachWithBigTip: bigTipRow,
});

console.log(`Each of ${people} pays ${shareFor(people)}`);

for (let percent = 10; percent <= 25; percent += 5) {
  console.log(`${percent}% tip: ${shareFor(people, percent)} each`);
}
