// Six villages; each list says which villages share a border.
const borders = {
  A: ["D", "E"],
  B: ["F"],
  C: ["E", "F"],
  D: ["A", "E", "F"],
  E: ["A", "C", "D", "F"],
  F: ["B", "C", "D", "E"],
};
const palette = ["red", "blue", "green"];

// Backtracking that counts every colour it tries, whether it fits or not.
function countTries(order) {
  const stats = { tries: 0 };
  const colouring = {};
  function place(index) {
    if (index === order.length) {
      return true;
    }
    const region = order[index];
    for (const colour of palette) {
      stats.tries += 1;
      if (borders[region].some((neighbour) => colouring[neighbour] === colour)) {
        continue;
      }
      colouring[region] = colour;
      if (place(index + 1)) {
        return true;
      }
      delete colouring[region];
    }
    return false;
  }
  place(0);
  return stats.tries;
}

console.log("Alphabetical:", countTries(["A", "B", "C", "D", "E", "F"]), "tries");

// Most neighbours first: compare the lengths of the two lists, largest first.
const busiest = Object.keys(borders).sort((a, b) => borders[b].length - borders[a].length);
console.log("Busiest first:", busiest.join(" "));
console.log("Busiest first:", countTries(busiest), "tries");
