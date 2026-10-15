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
