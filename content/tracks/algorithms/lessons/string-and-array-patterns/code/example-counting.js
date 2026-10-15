// Frequency count: one key per letter, the value is how often it appears.
const counts = {};
for (const ch of "banana") {
  counts[ch] = (counts[ch] ?? 0) + 1;
}
console.log(counts);

// Prefix sums: prefix[i] is the total of the first i numbers.
const rain = [3, 0, 5, 2, 6];
const prefix = [0];
for (const mm of rain) {
  prefix.push(prefix[prefix.length - 1] + mm);
}
console.log(prefix.join(" "));

// Rain from day 1 to day 3, without a loop:
console.log(prefix[4] - prefix[1]);
