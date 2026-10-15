// cart.js: the shopping cart of the Hillside Pantry web shop.
// You write tests for this file in cart.test.js. You do not change it.

export const FREE_SHIPPING_FROM = 50;
export const SHIPPING_FEE = 4.95;

// Rounds an amount of money to whole cents: 1.996 becomes 2.
export function roundCents(amount) {
  return Math.round(amount * 100) / 100;
}

// A new, empty cart. Each line holds one product and how many of it.
export function createCart() {
  return { lines: [], discount: null };
}

// Puts `quantity` of a product in the cart. Adding a product that is
// already there makes its line bigger instead of adding a second line.
export function addItem(cart, product, quantity = 1) {
  const line = cart.lines.find((l) => l.id === product.id);
  if (line) {
    line.quantity += quantity;
  } else {
    cart.lines.push({ id: product.id, name: product.name, price: product.price, quantity });
  }
}

// Takes one product's line out of the cart. The other lines stay.
export function removeItem(cart, id) {
  cart.lines = cart.lines.filter((line) => line.id !== id);
}

// Sets how many of a product the cart holds. 0 or less removes the line.
export function updateQuantity(cart, id, quantity) {
  if (quantity <= 0) {
    removeItem(cart, id);
    return;
  }
  const line = cart.lines.find((l) => l.id === id);
  if (line) {
    line.quantity = quantity;
  }
}

// What everything in the cart costs, before any discount.
export function subtotal(cart) {
  const sum = cart.lines.reduce((total, line) => total + line.price * line.quantity, 0);
  return roundCents(sum);
}

// Gives the cart a discount, replacing any earlier one. Two kinds:
//   { kind: "percent", amount: 10 }           10% off
//   { kind: "percent", amount: 20, max: 15 }  20% off, but never more than $15 off
//   { kind: "fixed", amount: 5 }              $5 off
export function applyDiscount(cart, discount) {
  cart.discount = discount;
}

// How much the discount takes off. Never more than the subtotal.
export function discountAmount(cart) {
  const discount = cart.discount;
  if (discount === null) {
    return 0;
  }
  const before = subtotal(cart);
  let off = discount.amount;
  if (discount.kind === "percent") {
    off = (before * discount.amount) / 100;
    if (discount.max !== undefined) {
      off = Math.min(off, discount.max);
    }
  }
  return roundCents(Math.min(off, before));
}

// Shipping for goods worth `amount`: free from FREE_SHIPPING_FROM up.
export function shippingFor(amount) {
  return amount >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
}

// What the customer pays: the goods after the discount, plus shipping.
// An empty cart costs nothing.
export function total(cart) {
  if (cart.lines.length === 0) {
    return 0;
  }
  const goods = roundCents(subtotal(cart) - discountAmount(cart));
  return roundCents(goods - discountAmount(cart) + shippingFor(goods));
}
