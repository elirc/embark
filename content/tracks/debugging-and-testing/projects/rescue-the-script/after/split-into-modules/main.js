// main.js: prints this week's report, then runs the tests in report.test.js.
// Do not change this file. The two export lines let Hoist's checks reach your functions.
import { buildReport } from "./report.js";
import "./report.test.js";

export * from "./report.js";
export * from "./format.js";

// This week's sales at the Hillside Pantry.
const WEEK = [
  { item: "Seed packet", category: "garden", price: 2.5, qty: 12 },
  { item: "Teapot", category: "kitchen", price: 24, qty: 5 },
  { item: "Cookbook", category: "books", price: 18, qty: 1 },
  { item: "Watering can", category: "garden", price: 15.5, qty: 4 },
  { item: "Mug", category: "kitchen", price: 8.25, qty: 10 },
  { item: "Tea towel", category: "kitchen", price: 6, qty: 3 },
];

const weekReport = buildReport(WEEK);
console.log(weekReport);
console.log("");
