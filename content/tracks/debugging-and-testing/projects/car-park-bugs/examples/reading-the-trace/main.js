// Orders from a toy shop. Only some of them are gifts.
const orders = [
  { item: "Kite", gift: { wrap: "blue" } },
  { item: "Yo-yo" },
];

function wrapColour(order) {
  return order.gift.wrap;
}

function label(order) {
  return `${order.item}, wrapped in ${wrapColour(order)}`;
}

for (const order of orders) {
  try {
    console.log(label(order));
  } catch (error) {
    // The trace lists the calls that were running, newest first.
    console.log(error.stack);
  }
}

// ?. stops at a missing value and gives undefined instead of an error.
function safeWrapColour(order) {
  return order.gift?.wrap ?? "plain paper";
}

for (const order of orders) {
  console.log(`${order.item}: ${safeWrapColour(order)}`);
}
