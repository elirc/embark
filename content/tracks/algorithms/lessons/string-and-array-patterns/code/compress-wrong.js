// "aaabcc" becomes "a3b1c2": each letter, then how many times it repeats in a row.
function compress(text) {
  const parts = [];
  let run = 1;
  for (let i = 1; i < text.length; i++) {
    if (text[i] === text[i - 1]) {
      run++;
    } else {
      parts.push(`${text[i - 1]}${run}`);
      run = 1;
    }
  }
  return parts.join("");
}

console.log(compress("aaabcc"));
