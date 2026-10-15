// Keep only the even numbers, in place.
// read visits every item; write marks where the next kept item goes.
const nums = [3, 8, 5, 2, 6, 7];
let write = 0;
for (let read = 0; read < nums.length; read++) {
  if (nums[read] % 2 === 0) {
    nums[write] = nums[read];
    write++;
  }
}
nums.length = write; // cut off everything after the kept items
console.log(nums);
