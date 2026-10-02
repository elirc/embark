const runs = [
  { day: "2026-05-12", km: 5 },
  { day: "2026-06-02", km: 12 },
  { day: "2026-05-03", km: 8 },
];

// A view: pick and order, without touching the original array.
function longestInMonth(list, month) {
  const inMonth = list.filter((run) => run.day.startsWith(month));
  return [...inMonth].sort((a, b) => b.km - a.km);
}

console.log(longestInMonth(runs, "2026-05"));
console.log(runs.map((run) => run.km));

// sort() changes the array it is called on, and returns that same array.
const sorted = runs.sort((a, b) => a.day.localeCompare(b.day));
console.log(sorted === runs, runs.map((run) => run.day));
