// prefix[i] holds the total of the first i numbers.
function buildPrefix(nums) {
  const prefix = [0];
  for (const n of nums) {
    prefix.push(prefix[prefix.length - 1] + {{add}});
  }
  return prefix;
}

// Total of nums[from] up to and including nums[to].
function rangeSum(prefix, from, to) {
  return prefix[{{end}}] - prefix[{{start}}];
}

const rain = [3, 0, 5, 2, 6];
const prefix = buildPrefix(rain);
console.log(rangeSum(prefix, 1, 3));
