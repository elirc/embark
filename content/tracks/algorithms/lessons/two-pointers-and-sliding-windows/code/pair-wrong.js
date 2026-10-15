import { countReads } from "./meter.js";

// Find two numbers at different positions in a sorted array that add up to target.
// Give back [smaller, larger], or null when no pair adds up.
function findPair(sorted, target) {
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[i] + sorted[j] === target) {
        return [sorted[i], sorted[j]];
      }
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
