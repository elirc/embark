const scores = [12, 7, 9, 15];

// A loop with a planted bug: it should add up every score.
let total = 0;
for (let i = 0; i < scores.length - 1; i++) {
  console.log(`probe: i is ${i}, adding ${scores[i]}`);
  total += scores[i];
}
console.log("total:", total, "but the scores add up to 43");

// for...of visits every item, with no counter to get wrong.
let sum = 0;
for (const score of scores) {
  sum += score;
}
console.log("for...of total:", sum);
