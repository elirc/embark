// The word that appears most often. On a tie, the word seen first wins.
// No words at all gives null.
function mostFrequent(words) {
  const counts = new Map();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  let best = null;
  let bestCount = 0;
  for (const [word, count] of counts) {
    if (count >= bestCount) {
      best = word;
      bestCount = count;
    }
  }
  return best;
}

console.log(mostFrequent(["oak", "elm", "oak", "ash", "elm", "oak"]));
