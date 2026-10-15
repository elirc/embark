// Largest sum of two items at different positions.
// Fewer than two items: give back null.
function maxPairSum(nums) {
  if (nums.length < 2) return null;
  let first = -Infinity;
  let second = -Infinity;
  for (const n of nums) {
    if (n > first) {
      second = first;
      first = n;
    } else if (n > second) {
      second = n;
    }
  }
  return first + second;
}

console.log(maxPairSum([5, 1, 9, 3]));
