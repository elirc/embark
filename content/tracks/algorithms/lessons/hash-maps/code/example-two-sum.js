// Two numbers that add up to the target, in an unsorted array.
// The Map remembers each number seen so far and its index.
const nums = [7, 2, 9, 4];
const target = 13;
const indexOf = new Map();
for (let i = 0; i < nums.length; i++) {
  const partner = target - nums[i];
  if (indexOf.has(partner)) {
    console.log("found", indexOf.get(partner), i);
    break;
  }
  indexOf.set(nums[i], i);
}
console.log(indexOf);
