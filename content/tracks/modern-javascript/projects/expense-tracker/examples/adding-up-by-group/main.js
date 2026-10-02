const sales = [
  { stall: "bread", cents: 450 },
  { stall: "fruit", cents: 300 },
  { stall: "bread", cents: 275 },
];

const byStall = {};
for (const sale of sales) {
  // The first time a stall appears, byStall[sale.stall] is undefined, so ?? gives 0.
  byStall[sale.stall] = (byStall[sale.stall] ?? 0) + sale.cents;
}
console.log(byStall);

for (const [stall, cents] of Object.entries(byStall)) {
  console.log(`${stall}: ${cents}`);
}

const total = sales.reduce((sum, sale) => sum + sale.cents, 0);
console.log(total, [].reduce((sum, n) => sum + n, 0));
console.log(0 ?? "none", 0 || "none");
