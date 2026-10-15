// Problem, in my own words:
// Input: an array of whole numbers, one step count per day.
// Output: the length of the longest run of days in a row
// where every day beats the day before.
// A single day is a run of 1. No days at all gives 0.

const examples = [
  { steps: [3, 5, 9, 2, 4], expected: 3 },
  { steps: [7, 7, 7], expected: 1 },
  { steps: [4], expected: 1 },
  { steps: [], expected: 0 },
];

for (const { steps, expected } of examples) {
  console.log(steps, "should give", expected);
}
