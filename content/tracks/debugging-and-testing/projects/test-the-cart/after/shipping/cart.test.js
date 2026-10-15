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

test("removing a product keeps every other line", () => {
  const cart = createCart();
  addItem(cart, TEA);
  addItem(cart, MUG);
  addItem(cart, HONEY);

  removeItem(cart, "mug");

  expect(cart.lines.map((line) => line.id)).toEqual(["tea", "honey"]);
});

test("a new quantity replaces the old one", () => {
  const cart = createCart();
  addItem(cart, TEA, 2);

  updateQuantity(cart, "tea", 5);

  expect(cart.lines[0].quantity).toBe(5);
});

test("a quantity of 0 removes the line", () => {
  const cart = createCart();
  addItem(cart, TEA, 2);
  addItem(cart, MUG);

  updateQuantity(cart, "tea", 0);

  expect(cart.lines.map((line) => line.id)).toEqual(["mug"]);
});

test("10% off 19.99 takes 2.00 off", () => {
  const cart = createCart();
  addItem(cart, HONEY);

  applyDiscount(cart, { kind: "percent", amount: 10 });

  expect(discountAmount(cart)).toBeCloseTo(2);
});

test("a percent discount never takes off more than its max", () => {
  const cart = createCart();
  addItem(cart, LAMP, 2);

  applyDiscount(cart, { kind: "percent", amount: 20, max: 15 });

  expect(discountAmount(cart)).toBeCloseTo(15);
});

test("a fixed discount never takes off more than the subtotal", () => {
  const cart = createCart();
  addItem(cart, TEA);

  applyDiscount(cart, { kind: "fixed", amount: 10 });

  expect(discountAmount(cart)).toBeCloseTo(4.5);
});

test("shipping is free for goods worth exactly 50", () => {
  expect(shippingFor(50)).toBe(0);
});

test("shipping costs the fee for goods worth 49.99", () => {
  expect(shippingFor(49.99)).toBe(4.95);
});

test("an empty cart has a subtotal of 0", () => {
  const cart = createCart();

  expect(subtotal(cart)).toBe(0);
});

test("an empty cart costs nothing, not even shipping", () => {
  const cart = createCart();

  expect(total(cart)).toBe(0);
});
