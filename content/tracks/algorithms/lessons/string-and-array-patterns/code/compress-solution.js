// "aaabcc" becomes "a3b1c2": each letter, then how many times it repeats in a row.
function compress(text) {
  const parts = [];
  let run = 0;
  for (let i = 0; i < text.length; i++) {
    run++;
    if (text[i] !== text[i + 1]) {
      parts.push(`${text[i]}${run}`);
      run = 0;
    }
  }
  return parts.join("");
}

console.log(compress("aaabcc"));
