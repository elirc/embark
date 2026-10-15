import { countReads } from "./meter.js";

// Indexes [i, j] (i before j) of two numbers that add up to target, or null.
function twoSum(nums, target) {
  // your code here
}

console.log(twoSum([7, 2, 9, 4], 13));

// Speed test on 200 numbers with no matching pair. Leave this part as it is.
const big = Array.from({ length: 200 }, (_, i) => i * 2);
const reads = countReads(twoSum, big, 1);
console.log("Items read:", reads);
const fastEnough = reads <= 5 * big.length;
