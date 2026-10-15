const nums = [2, 4, 5, 8, 11];
let left = 0;
let right = nums.length - 1;
while (left < right) {
  const sum = nums[left] + nums[right];
  console.log(left, right, sum);
  if (sum === 12) {
    break;
  }
  if (sum < 12) {
    left++;
  } else {
    right--;
  }
}
