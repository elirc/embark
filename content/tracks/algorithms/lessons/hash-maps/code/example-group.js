// Group words by their length: the length is the key, an array of words the value.
const words = ["fig", "plum", "kiwi", "pear", "yam", "lime"];
const byLength = new Map();
for (const word of words) {
  const key = word.length;
  if (!byLength.has(key)) {
    byLength.set(key, []);
  }
  byLength.get(key).push(word);
}
console.log(byLength);
console.log([...byLength.values()]);

// The anagram key: the same letters sorted, so "tea" and "eat" share one.
console.log([..."tea"].sort().join(""), [..."eat"].sort().join(""));
