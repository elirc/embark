const colours = ["red", "green", "blue", "gold", "plum"];

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const mixed = shuffle(colours);
console.log("Shuffled:", mixed);
console.log("Original:", colours);
console.log("Shuffled again:", shuffle(colours));
