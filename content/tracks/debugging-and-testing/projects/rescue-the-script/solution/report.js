// report.js: builds the weekly sales report for the Hillside Pantry shop.
// Every sale is in one of three categories: kitchen, garden or books.
import { formatMoney } from "./format.js";

const BULK_QUANTITY = 10;
const BULK_DISCOUNT = 0.1;
const LARGE_ORDER = 100;
const MEDIUM_ORDER = 50;

export function saleAmount(sale) {
  let amount = sale.price * sale.qty;
  if (sale.qty >= BULK_QUANTITY) {
    amount = amount * (1 - BULK_DISCOUNT);
  }
  return amount;
}

export function orderSize(amount) {
  if (amount >= LARGE_ORDER) {
    return "large";
  }
  if (amount >= MEDIUM_ORDER) {
    return "medium";
  }
  return "small";
}

export function categoryLine(sales, category, label) {
  const inCategory = sales.filter((sale) => sale.category === category);
  const sum = inCategory.reduce((total, sale) => total + saleAmount(sale), 0);
  const word = inCategory.length === 1 ? "sale" : "sales";
  return label + ": " + inCategory.length + " " + word + ", " + formatMoney(sum);
}

export function buildReport(sales) {
  if (sales.length === 0) {
    return "SALES REPORT\nNo sales this week.";
  }
  let report = "SALES REPORT\n";
  report = report + categoryLine(sales, "kitchen", "Kitchen") + "\n";
  report = report + categoryLine(sales, "garden", "Garden") + "\n";
  report = report + categoryLine(sales, "books", "Books") + "\n";
  const grandTotal = sales.reduce((total, sale) => total + saleAmount(sale), 0);
  report = report + "Total: " + formatMoney(grandTotal) + "\n";
  // best
  const best = sales.reduce((top, sale) => (saleAmount(sale) > saleAmount(top) ? sale : top));
  report = report + "Best sale: " + best.item + ", " + formatMoney(saleAmount(best)) + "\n";
  // sizes
  const sizes = { large: 0, medium: 0, small: 0 };
  for (const sale of sales) {
    sizes[orderSize(saleAmount(sale))] += 1;
  }
  report = report + "Order sizes: " + sizes.large + " large, " + sizes.medium + " medium, " + sizes.small + " small";
  return report;
}
