// report.js: builds the weekly sales report for the Hillside Pantry shop.
// Every sale is in one of three categories: kitchen, garden or books.

export function buildReport(d) {
  if (d.length === 0) {
    return "SALES REPORT\nNo sales this week.";
  }
  let out = "SALES REPORT\n";
  let t = 0;
  // kitchen
  let n1 = 0;
  let s1 = 0;
  for (let i = 0; i < d.length; i++) {
    if (d[i].category === "kitchen") {
      let a = d[i].price * d[i].qty;
      if (d[i].qty >= 10) {
        a = a * 0.9;
      }
      n1 = n1 + 1;
      s1 = s1 + a;
    }
  }
  out = out + "Kitchen: " + n1 + (n1 === 1 ? " sale, $" : " sales, $") + s1.toFixed(2) + "\n";
  t = t + s1;
  // garden
  let n2 = 0;
  let s2 = 0;
  for (let i = 0; i < d.length; i++) {
    if (d[i].category === "garden") {
      let a = d[i].price * d[i].qty;
      if (d[i].qty >= 10) {
        a = a * 0.9;
      }
      n2 = n2 + 1;
      s2 = s2 + a;
    }
  }
  out = out + "Garden: " + n2 + (n2 === 1 ? " sale, $" : " sales, $") + s2.toFixed(2) + "\n";
  t = t + s2;
  // books
  let n3 = 0;
  let s3 = 0;
  for (let i = 0; i < d.length; i++) {
    if (d[i].category === "books") {
      let a = d[i].price * d[i].qty;
      if (d[i].qty >= 10) {
        a = a * 0.9;
      }
      n3 = n3 + 1;
      s3 = s3 + a;
    }
  }
  out = out + "Books: " + n3 + (n3 === 1 ? " sale, $" : " sales, $") + s3.toFixed(2) + "\n";
  t = t + s3;
  out = out + "Total: $" + t.toFixed(2) + "\n";
  // best
  d.sort((x, y) => {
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
  let ab = d[0].price * d[0].qty;
  if (d[0].qty >= 10) {
    ab = ab * 0.9;
  }
  out = out + "Best sale: " + d[0].item + ", $" + ab.toFixed(2) + "\n";
  // sizes
  let big = 0;
  let mid = 0;
  let small = 0;
  for (let i = 0; i < d.length; i++) {
    let a = d[i].price * d[i].qty;
    if (d[i].qty >= 10) {
      a = a * 0.9;
    }
    if (a >= 50) {
      if (a >= 100) {
        big = big + 1;
      } else {
        mid = mid + 1;
      }
    } else {
      small = small + 1;
    }
  }
  out = out + "Order sizes: " + big + " large, " + mid + " medium, " + small + " small";
  return out;
}
