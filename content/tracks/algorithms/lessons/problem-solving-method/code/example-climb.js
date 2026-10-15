// Brute force: start a climb at every day and walk forward.
function longestClimbSlow(steps) {
  let best = 0;
  for (let start = 0; start < steps.length; start++) {
    let end = start;
    while (end + 1 < steps.length && steps[end + 1] > steps[end]) {
      end++;
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}

// One pass: carry the climb ending today and the best so far.
function longestClimb(steps) {
  if (steps.length === 0) return 0;
  let run = 1;
  let best = 1;
  for (let i = 1; i < steps.length; i++) {
    run = steps[i] > steps[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

const examples = [
  { steps: [3, 5, 9, 2, 4], expected: 3 },
  { steps: [7, 7, 7], expected: 1 },
  { steps: [4], expected: 1 },
  { steps: [], expected: 0 },
  { steps: [1, 2, 3, 4], expected: 4 },
];

for (const { steps, expected } of examples) {
  const slow = longestClimbSlow(steps);
  const fast = longestClimb(steps);
  const ok = slow === expected && fast === expected;
  console.log(ok ? "pass" : "FAIL", steps, "->", fast);
}
