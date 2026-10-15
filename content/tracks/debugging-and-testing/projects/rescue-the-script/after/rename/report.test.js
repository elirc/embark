// report.test.js: the tests that guard report.js. They all pass now.
// Keep them passing after every change you make. Do not change this file.
import { test, describe, expect } from "hoist/test";
import { buildReport } from "./report.js";

// A sale, written short: sale("Teapot", "kitchen", 24, 2).
function sale(item, category, price, qty) {
  return { item, category, price, qty };
}

describe("buildReport", () => {
  test("starts with the title", () => {
    const report = buildReport([sale("Teapot", "kitchen", 24, 1)]);

    expect(report.split("\n")[0]).toBe("SALES REPORT");
  });

  test("counts and adds up the sales in each category", () => {
    const report = buildReport([
      sale("Teapot", "kitchen", 24, 1),
      sale("Mug", "kitchen", 8.25, 2),
      sale("Trowel", "garden", 11, 1),
    ]);

    expect(report).toContain("Kitchen: 2 sales, $40.50");
    expect(report).toContain("Garden: 1 sale, $11.00");
    expect(report).toContain("Books: 0 sales, $0.00");
  });

  test("takes 10% off a sale of 10 items", () => {
    const report = buildReport([sale("Seed packet", "garden", 1.5, 10)]);

    expect(report).toContain("Garden: 1 sale, $13.50");
  });

  test("takes nothing off a sale of 9 items", () => {
    const report = buildReport([sale("Seed packet", "garden", 2, 9)]);

    expect(report).toContain("Garden: 1 sale, $18.00");
  });

  test("adds every category into the total", () => {
    const report = buildReport([
      sale("Teapot", "kitchen", 24, 1),
      sale("Trowel", "garden", 11, 2),
      sale("Cookbook", "books", 18, 1),
    ]);

    expect(report).toContain("Total: $64.00");
  });

  test("names the best sale after its discount", () => {
    // 10 mugs make 82.50, or 74.25 after the discount. 3 trowels make 75.00.
    const report = buildReport([sale("Mug", "kitchen", 8.25, 10), sale("Trowel", "garden", 25, 3)]);

    expect(report).toContain("Best sale: Trowel, $75.00");
  });

  test("sorts orders into large, medium and small", () => {
    const report = buildReport([
      sale("Teapot", "kitchen", 100, 1),
      sale("Kettle", "kitchen", 99.99, 1),
      sale("Planter", "garden", 50, 1),
      sale("Twine", "garden", 49.99, 1),
    ]);

    expect(report).toContain("Order sizes: 1 large, 2 medium, 1 small");
  });

  test("says so when there are no sales", () => {
    expect(buildReport([])).toBe("SALES REPORT\nNo sales this week.");
  });

  test("builds the whole report, line by line", () => {
    const report = buildReport([
      sale("Cookbook", "books", 18, 2),
      sale("Teapot", "kitchen", 24, 3),
      sale("Seed packet", "garden", 2.5, 20),
    ]);

    expect(report).toBe(
      "SALES REPORT\n" +
        "Kitchen: 1 sale, $72.00\n" +
        "Garden: 1 sale, $45.00\n" +
        "Books: 1 sale, $36.00\n" +
        "Total: $153.00\n" +
        "Best sale: Teapot, $72.00\n" +
        "Order sizes: 0 large, 1 medium, 2 small",
    );
  });
});
