// Index of the first character that appears exactly once, or -1 if there is none.
function firstUnique(text) {
  const counts = new Map();
  for (const ch of text) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (let i = 0; i < text.length; i++) {
    if (counts.get(text[i]) === 1) {
      return i;
    }
  }
  return -1;
}

console.log(firstUnique("swiss"));
