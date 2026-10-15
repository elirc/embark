// Can the word be spelled with these letter tiles? Each tile can be used once.
function canSpell(word, tiles) {
  const counts = {};
  for (const ch of tiles) {
    counts[ch] = (counts[ch] ?? 0) + 1;
  }
  for (const ch of word) {
    if (!counts[ch]) {
      return false;
    }
    counts[ch]--;
  }
  return true;
}

console.log(canSpell("tea", "eat"));
console.log(canSpell("tee", "eat"));
