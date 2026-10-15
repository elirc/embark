// Count votes with a Map: one key per colour, the value is its count.
const votes = ["red", "blue", "red", "green", "blue", "red"];
const counts = new Map();
for (const colour of votes) {
  counts.set(colour, (counts.get(colour) ?? 0) + 1);
}
console.log(counts);
console.log(counts.get("red"), counts.has("pink"));
