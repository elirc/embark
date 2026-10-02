// Rainfall chart: a year of rain in three cities
// Monthly rainfall from January to December. The Westmere gauge measures in inches.
import { bar, line } from "hoist/chart";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const rainfall = {
  Northport: { units: "mm", monthly: [98, 76, 81, 60, 55, 48, 52, 61, 74, 102, 118, 110] },
  Southvale: { units: "mm", monthly: [40, 38, 45, 52, 60, 30, 18, 22, 35, 50, 58, 47] },
  Westmere: { units: "in", monthly: [3.1, 2.6, 2.4, 1.9, 1.5, 1.2, 1, 1.4, 2, 2.9, 3.4, 3.5] },
};

// Your functions go here.
function toMm(inches) {
  return Math.round(inches * 25.4);
}

function sum(numbers) {
  return numbers.reduce((total, n) => total + n, 0);
}

function average(numbers) {
  return sum(numbers) / numbers.length;
}

function wettestMonth(monthly) {
  const most = Math.max(...monthly);
  return months[monthly.indexOf(most)];
}

function quarterTotals(monthly) {
  const quarters = [];
  for (let start = 0; start < 12; start += 3) {
    quarters.push(sum(monthly.slice(start, start + 3)));
  }
  return quarters;
}

// Your code goes here, section by section.
// 1. The cities, and Northport's year as bars.
const cities = Object.keys(rainfall);
console.log(`Cities: ${cities.join(", ")}`);

const northportBars = months.map((month, i) => ({
  label: month,
  value: rainfall.Northport.monthly[i],
}));
bar(northportBars);

// 2. Every city in millimetres.
console.log(`Westmere in January: ${toMm(rainfall.Westmere.monthly[0])} mm`);

const byCity = Object.entries(rainfall).map(([cityName, data]) => ({
  name: cityName,
  monthly: data.units === "in" ? data.monthly.map(toMm) : data.monthly,
}));
bar(byCity[2].monthly, { labels: months });

// 3. Totals and averages.
for (const city of byCity) {
  const yearly = sum(city.monthly);
  const perMonth = average(city.monthly).toFixed(1);
  console.log(`${city.name}: ${yearly} mm in the year, ${perMonth} mm a month on average`);
}

const totals = byCity.map((city) => ({ label: city.name, value: sum(city.monthly) }));
bar(totals, { title: "Rain in a year (mm)" });

// 4. The wettest month in each city.
for (const city of byCity) {
  const most = Math.max(...city.monthly);
  console.log(`Wettest month in ${city.name}: ${wettestMonth(city.monthly)} (${most} mm)`);
}

// 5. Northport and Southvale, month by month.
const north = byCity[0].monthly;
const south = byCity[1].monthly;
const difference = months.map((month, i) => ({ label: month, value: north[i] - south[i] }));
line(difference, { title: "Northport minus Southvale (mm)" });

const wetterMonths = difference.filter((point) => point.value > 0).length;
console.log(`Northport is wetter in ${wetterMonths} of 12 months`);

// 6. Both cities side by side, quarter by quarter.
console.log(`Northport by quarter: ${quarterTotals(north).join(", ")}`);

const grouped = [];
for (let q = 0; q < 4; q++) {
  for (const city of [byCity[0], byCity[1]]) {
    grouped.push({ label: `Q${q + 1} ${city.name[0]}`, value: quarterTotals(city.monthly)[q] });
  }
}

bar(grouped, {
  title: "Rain per quarter: Northport and Southvale",
  xLabel: "N = Northport, S = Southvale",
  yLabel: "mm",
});
