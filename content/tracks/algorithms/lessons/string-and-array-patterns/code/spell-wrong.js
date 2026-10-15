// Can the word be spelled with these letter tiles? Each tile can be used once.
function canSpell(word, tiles) {
  for (const ch of word) {
    if (!tiles.includes(ch)) {
      return false;
    }
  }
  return true;
}

console.log(canSpell("tea", "eat"));
console.log(canSpell("tee", "eat"));
