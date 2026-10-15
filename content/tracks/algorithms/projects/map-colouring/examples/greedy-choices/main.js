// Four stalls in a row at a market; neighbours must have different awnings.
const borders = { A: ["B"], B: ["A", "C"], C: ["B", "D"], D: ["C"] };
const awnings = ["red", "blue", "green"];

function canUse(colouring, stall, colour) {
  return borders[stall].every((neighbour) => colouring[neighbour] !== colour);
}

// Greedy: each stall in turn takes the first awning it can, and never changes it.
function greedy(order) {
  const colouring = {};
  for (const stall of order) {
    colouring[stall] = awnings.find((colour) => canUse(colouring, stall, colour));
  }
  return colouring;
}

const inRow = greedy(["A", "B", "C", "D"]);
const endsFirst = greedy(["A", "D", "B", "C"]);
console.log(inRow, new Set(Object.values(inRow)).size, "colours");
console.log(endsFirst, new Set(Object.values(endsFirst)).size, "colours");
