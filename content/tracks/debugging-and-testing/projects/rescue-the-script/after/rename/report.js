// report.js: builds the weekly sales report for the Hillside Pantry shop.
// Every sale is in one of three categories: kitchen, garden or books.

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
      let amount = sales[i].price * sales[i].qty;
      if (sales[i].qty >= 10) {
        amount = amount * 0.9;
      }
      n1 = n1 + 1;
      s1 = s1 + amount;
    }
  }
  report = report + "Kitchen: " + n1 + (n1 === 1 ? " sale, $" : " sales, $") + s1.toFixed(2) + "\n";
  grandTotal = grandTotal + s1;
  // garden
  let n2 = 0;
  let s2 = 0;
  for (let i = 0; i < sales.length; i++) {
    if (sales[i].category === "garden") {
      let amount = sales[i].price * sales[i].qty;
      if (sales[i].qty >= 10) {
        amount = amount * 0.9;
      }
      n2 = n2 + 1;
      s2 = s2 + amount;
    }
  }
  report = report + "Garden: " + n2 + (n2 === 1 ? " sale, $" : " sales, $") + s2.toFixed(2) + "\n";
  grandTotal = grandTotal + s2;
  // books
  let n3 = 0;
  let s3 = 0;
  for (let i = 0; i < sales.length; i++) {
    if (sales[i].category === "books") {
      let amount = sales[i].price * sales[i].qty;
      if (sales[i].qty >= 10) {
        amount = amount * 0.9;
      }
      n3 = n3 + 1;
      s3 = s3 + amount;
    }
  }
  report = report + "Books: " + n3 + (n3 === 1 ? " sale, $" : " sales, $") + s3.toFixed(2) + "\n";
  grandTotal = grandTotal + s3;
  report = report + "Total: $" + grandTotal.toFixed(2) + "\n";
  // best
  sales.sort((x, y) => {
    let ax = x.price * x.qty;
    if (x.qty >= 10) {
      ax = ax * 0.9;
    }
    let ay = y.price * y.qty;
    if (y.qty >= 10) {
      ay = ay * 0.9;
    }
    return ay - ax;
  });
  let bestAmount = sales[0].price * sales[0].qty;
  if (sales[0].qty >= 10) {
    bestAmount = bestAmount * 0.9;
  }
  report = report + "Best sale: " + sales[0].item + ", $" + bestAmount.toFixed(2) + "\n";
  // sizes
  let big = 0;
  let mid = 0;
  let small = 0;
  for (let i = 0; i < sales.length; i++) {
    let amount = sales[i].price * sales[i].qty;
    if (sales[i].qty >= 10) {
      amount = amount * 0.9;
    }
    if (amount >= 50) {
      if (amount >= 100) {
        big = big + 1;
      } else {
        mid = mid + 1;
      }
    } else {
      small = small + 1;
    }
  }
  report = report + "Order sizes: " + big + " large, " + mid + " medium, " + small + " small";
  return report;
}
