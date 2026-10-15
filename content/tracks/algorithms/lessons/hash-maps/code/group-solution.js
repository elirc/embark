// Put words made of the same letters into one group, in the order groups first appear.
function groupAnagrams(words) {
  const groups = new Map();
  for (const word of words) {
    const key = [...word].sort().join("");
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(word);
  }
  return [...groups.values()];
}

console.log(groupAnagrams(["tea", "eat", "tan", "ate", "nat", "bat"]));
