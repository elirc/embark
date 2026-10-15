// Index of the first character that appears exactly once, or -1 if there is none.
function firstUnique(text) {
  const counts = new Map();
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
    if (counts.get(ch) === 1) {
      return i;
    }
  }
  return -1;
}

console.log(firstUnique("swiss"));
