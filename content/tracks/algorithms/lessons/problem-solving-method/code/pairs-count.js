function countComparisons(n) {
  let comparisons = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      comparisons++;
    }
  }
  return comparisons;
}

console.log(countComparisons(4));
console.log(countComparisons(8));
