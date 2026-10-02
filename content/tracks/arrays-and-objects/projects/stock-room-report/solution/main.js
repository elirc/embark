// Stock room report: the Friday count at Larkfield Hardware
// Each record is one line of the stock sheet: the item, its category,
// how many are on the shelf (qty) and the price of one (unitPrice).
import { render } from "hoist/card";
import { bar } from "hoist/chart";

const stock = [
  { item: "Claw hammer", category: "Tools", qty: 14, unitPrice: 12.5 },
  { item: "Tape measure", category: "Tools", qty: 3, unitPrice: 8 },
  { item: "Hand saw", category: "Tools", qty: 6, unitPrice: 18 },
  { item: "Wood screws (box)", category: "Fixings", qty: 40, unitPrice: 4.5 },
  { item: "Wall plugs (bag)", category: "Fixings", qty: 2, unitPrice: 3 },
  { item: "Hinges (pair)", category: "Fixings", qty: 25, unitPrice: 6 },
  { item: "White emulsion 5L", category: "Paint", qty: 9, unitPrice: 22 },
  { item: "Gloss red 1L", category: "Paint", qty: 4, unitPrice: 11 },
  { item: "Roller set", category: "Paint", qty: 12, unitPrice: 9.5 },
  { item: "Seed tray", category: "Garden", qty: 30, unitPrice: 2.5 },
  { item: "Garden hose 15m", category: "Garden", qty: 1, unitPrice: 27 },
  { item: "Pruning shears", category: "Garden", qty: 7, unitPrice: 15 },
];
const lowStockLimit = 5;

// Your code goes here.
const lowStock = stock.filter((record) => record.qty < lowStockLimit);

function stockValue(record) {
  return record.qty * record.unitPrice;
}

const stockTotal = stock.reduce((sum, record) => sum + stockValue(record), 0);

const topRecord = stock.reduce((best, record) => {
  return stockValue(record) > stockValue(best) ? record : best;
});

const categoryTotals = stock.reduce((totals, record) => {
  totals[record.category] = (totals[record.category] || 0) + stockValue(record);
  return totals;
}, {});

const ranked = Object.entries(categoryTotals)
  .map(([category, value]) => ({ category, value }))
  .sort((a, b) => b.value - a.value);

// The report card. Each row shows a question mark until your code works it out.
const reorderList = lowStock.map((record) => record.item);
const totalValue = `$${stockTotal}`;
const topItem = `${topRecord.item} ($${stockValue(topRecord)})`;
const byCategory = ranked.map((row) => `${row.category}: $${row.value}`).join("\n");

render({
  title: "Larkfield Hardware stock report",
  records: stock.length,
  reorder: reorderList,
  totalValue: totalValue,
  mostValuable: topItem,
  categories: byCategory,
});

// The chart.
const chartData = ranked.map((row) => ({ label: row.category, value: row.value }));
bar(chartData, { title: "Stock value by category", yLabel: "Dollars" });
