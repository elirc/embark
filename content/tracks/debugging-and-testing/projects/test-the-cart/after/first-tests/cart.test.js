// cart.test.js: your tests for cart.js.
// Hoist runs this file first, then runs your tests one at a time.
import { test, describe, expect } from "hoist/test";
import {
  createCart,
  addItem,
  removeItem,
  updateQuantity,
  subtotal,
  applyDiscount,
  discountAmount,
  shippingFor,
  total,
} from "./cart.js";

// Products to put in carts. Prices are in dollars.
const TEA = { id: "tea", name: "Green tea", price: 4.5 };
const MUG = { id: "mug", name: "Stone mug", price: 12 };
const HONEY = { id: "honey", name: "Clover honey", price: 19.99 };
const LAMP = { id: "lamp", name: "Reading lamp", price: 52 };

// Write your tests below this line.

test("adding a product puts one line in the cart", () => {
  const cart = createCart();

  addItem(cart, TEA);

  expect(cart.lines).toEqual([{ id: "tea", name: "Green tea", price: 4.5, quantity: 1 }]);
});

test("adding with a quantity stores that quantity", () => {
  const cart = createCart();

  addItem(cart, MUG, 3);

  expect(cart.lines[0].quantity).toBe(3);
});

test("adding the same product again makes its line bigger", () => {
  const cart = createCart();

  addItem(cart, TEA);
  addItem(cart, TEA, 2);

  expect(cart.lines).toHaveLength(1);
  expect(cart.lines[0].quantity).toBe(3);
});

test("subtotal multiplies each price by its quantity", () => {
  const cart = createCart();
  addItem(cart, TEA, 3);
  addItem(cart, MUG);

  expect(subtotal(cart)).toBeCloseTo(25.5);
});
