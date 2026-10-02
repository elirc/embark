const COLOURS = ["teal", "coral", "gold"];

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Spread the list twice to get every colour two times.
const pairs = [...COLOURS, ...COLOURS];
console.log(pairs);

const state = {
  tiles: shuffle(pairs),
};

const tilesBox = document.querySelector("#tiles");

function render() {
  tilesBox.innerHTML = "";
  state.tiles.forEach((colour, index) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.dataset.index = index;
    tile.textContent = colour;
    tile.style.borderColor = colour;
    tilesBox.append(tile);
  });
}

render();
