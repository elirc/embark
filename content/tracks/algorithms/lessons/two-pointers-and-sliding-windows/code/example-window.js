// Longest stretch of text with no repeated character.
function longestUnique(text) {
  const inWindow = new Set();
  let left = 0;
  let best = 0;
  for (let right = 0; right < text.length; right++) {
    while (inWindow.has(text[right])) {
      inWindow.delete(text[left]); // shrink from the left
      left++;
    }
    inWindow.add(text[right]); // grow to the right
    best = Math.max(best, right - left + 1);
  }
  return best;
}

console.log(longestUnique("abcbda"));
