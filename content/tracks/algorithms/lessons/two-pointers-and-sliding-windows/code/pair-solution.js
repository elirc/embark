import { countReads } from "./meter.js";

// Find two numbers at different positions in a sorted array that add up to target.
// Give back [smaller, larger], or null when no pair adds up.
function findPair(sorted, target) {
  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    const sum = sorted[left] + sorted[right];
    if (sum === target) {
      return [sorted[left], sorted[right]];
    }
    if (sum < target) {
      left++;
    } else {
      right--;
    }
  }
  return null;
}

console.log(findPair([1, 3, 4, 6, 9, 11], 13));

// Speed test on 200 sorted numbers with no matching pair. Leave this part as it is.
const big = Array.from({ length: 200 }, (_, i) => i * 2);
const reads = countReads(findPair, big, 1000);
console.log("Items read:", reads);
const fastEnough = reads <= 5 * big.length;
