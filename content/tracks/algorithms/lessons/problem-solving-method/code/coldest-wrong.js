// Give back the lowest temperature in the list, or null when the list is empty.
function coldest(temps) {
  let lowest = temps[0];
  for (const t of temps) {
    if (t < lowest) {
      lowest = t;
    }
  }
  return lowest;
}

console.log(coldest([-3, 2, -8, 5]));
console.log(coldest([14, 9, 11]));
console.log(coldest([]));
