// Memory match
// The symbols and the delay are given and locked. Write your code below the line.
const SYMBOLS = ["🍎", "🍋", "🍇", "🍒", "🥕", "🌽", "🍄", "🥝"];
const PAIR_DELAY = 800; // how long two cards stay face up before they are compared, in ms

// ---- Your code goes below this line. ----

const grid = document.querySelector("#grid");

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const state = {
  deck: shuffle([...SYMBOLS, ...SYMBOLS]),
};

function render() {
  grid.innerHTML = "";
  state.deck.forEach((symbol) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.textContent = symbol;
    grid.append(card);
  });
}

render();
