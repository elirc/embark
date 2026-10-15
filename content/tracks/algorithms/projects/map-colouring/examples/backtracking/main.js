// Three friends who all know each other, and a fourth who knows only one of them.
const borders = { A: ["B", "C"], B: ["A", "C", "D"], C: ["A", "B"], D: ["B"] };
const order = ["A", "B", "C", "D"];

function canUse(colouring, region, colour) {
  return borders[region].every((neighbour) => colouring[neighbour] !== colour);
}

function colourAll(palette) {
  const colouring = {};

  function place(index) {
    if (index === order.length) {
      return true; // every region has a colour
    }
    const region = order[index];
    for (const colour of palette) {
      if (!canUse(colouring, region, colour)) {
        continue;
      }
      colouring[region] = colour; // choose
      console.log(`  ${region} tries ${colour}`);
      if (place(index + 1)) {
        return true; // explore: the rest worked out
      }
      delete colouring[region]; // unchoose, then try the next colour
      console.log(`  ${region} gives back ${colour}`);
    }
    return false; // no colour works here: the caller must change its choice
  }

  return place(0) ? colouring : null;
}

console.log("With 3 colours:");
console.log(colourAll(["red", "blue", "green"]));
console.log("With 2 colours:");
console.log(colourAll(["red", "blue"]));
