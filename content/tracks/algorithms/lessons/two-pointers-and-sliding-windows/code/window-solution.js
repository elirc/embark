import { countReads } from "./meter.js";

// Largest sum of k numbers in a row. Give back null when there are fewer than k numbers.
function maxWindowSum(nums, k) {
  if (nums.length < k) {
    return null;
  }
  let sum = 0;
  for (let i = 0; i < k; i++) {
    sum += nums[i];
  }
  let best = sum;
  for (let right = k; right < nums.length; right++) {
    sum += nums[right] - nums[right - k];
    best = Math.max(best, sum);
  }
  return best;
}

console.log(maxWindowSum([2, 1, 5, 1, 3, 2], 3));

// Speed test: 200 numbers, windows of 100. Leave this part as it is.
const big = Array.from({ length: 200 }, (_, i) => i % 7);
const reads = countReads(maxWindowSum, big, 100);
console.log("Items read:", reads);
const fastEnough = reads <= 5 * big.length;
