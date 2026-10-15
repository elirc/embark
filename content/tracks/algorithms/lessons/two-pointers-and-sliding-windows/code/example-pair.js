// Two numbers in a sorted array that add up to the target.
const nums = [1, 3, 4, 6, 9, 11];
const target = 13;
let left = 0;
let right = nums.length - 1;
while (left < right) {
  const sum = nums[left] + nums[right];
  if (sum === target) {
    break;
  }
  if (sum < target) {
    left++; // too small: the only way up is a bigger left number
  } else {
    right--; // too big: the only way down is a smaller right number
  }
}
console.log(nums[left], nums[right]);
