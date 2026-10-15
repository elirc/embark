// report.js: builds the weekly sales report for the Hillside Pantry shop.
// Every sale is in one of three categories: kitchen, garden or books.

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

export function buildReport(sales) {
  if (sales.length === 0) {
    return "SALES REPORT\nNo sales this week.";
  }
  let report = "SALES REPORT\n";
  let grandTotal = 0;
  // kitchen
  let n1 = 0;
  let s1 = 0;
  for (let i = 0; i < sales.length; i++) {
    if (sales[i].category === "kitchen") {
      n1 = n1 + 1;
      s1 = s1 + saleAmount(sales[i]);
    }
  }
  report = report + "Kitchen: " + n1 + (n1 === 1 ? " sale, $" : " sales, $") + s1.toFixed(2) + "\n";
  grandTotal = grandTotal + s1;
  // garden
  let n2 = 0;
  let s2 = 0;
  for (let i = 0; i < sales.length; i++) {
    if (sales[i].category === "garden") {
      n2 = n2 + 1;
      s2 = s2 + saleAmount(sales[i]);
    }
  }
  report = report + "Garden: " + n2 + (n2 === 1 ? " sale, $" : " sales, $") + s2.toFixed(2) + "\n";
  grandTotal = grandTotal + s2;
  // books
  let n3 = 0;
  let s3 = 0;
  for (let i = 0; i < sales.length; i++) {
    if (sales[i].category === "books") {
      n3 = n3 + 1;
      s3 = s3 + saleAmount(sales[i]);
    }
  }
  report = report + "Books: " + n3 + (n3 === 1 ? " sale, $" : " sales, $") + s3.toFixed(2) + "\n";
  grandTotal = grandTotal + s3;
  report = report + "Total: $" + grandTotal.toFixed(2) + "\n";
  // best
  sales.sort((x, y) => saleAmount(y) - saleAmount(x));
  report = report + "Best sale: " + sales[0].item + ", $" + saleAmount(sales[0]).toFixed(2) + "\n";
  // sizes
  const sizes = { large: 0, medium: 0, small: 0 };
  for (const sale of sales) {
    sizes[orderSize(saleAmount(sale))] += 1;
  }
  report = report + "Order sizes: " + sizes.large + " large, " + sizes.medium + " medium, " + sizes.small + " small";
  return report;
}
