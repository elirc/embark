// A palindrome reads the same from both ends, ignoring capitals and spaces.
function isPalindrome(text) {
  const clean = text.toLowerCase().replaceAll(" ", "");
  let left = 0;
  let right = clean.length - 1;
  while (left < right) {
    if (clean[left] !== clean[right]) {
      return false;
    }
    left++;
    right--;
  }
  return true;
}

console.log(isPalindrome("Never odd or even"));
console.log(isPalindrome("hoist"));
