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
  flipped: [],
  matched: [],
};

function render() {
  grid.innerHTML = "";
  state.deck.forEach((symbol, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.index = index;
    if (state.flipped.includes(index) || state.matched.includes(index)) {
      card.classList.add("face-up");
      card.textContent = symbol;
    } else {
      card.textContent = "?";
    }
    if (state.matched.includes(index)) {
      card.classList.add("matched");
    }
    grid.append(card);
  });
}

function checkPair() {
  const [first, second] = state.flipped;
  if (state.deck[first] === state.deck[second]) {
    state.matched.push(first, second);
  }
  state.flipped = [];
  render();
}

function flipCard(index) {
  if (state.flipped.length === 2) {
    return;
  }
  if (state.flipped.includes(index) || state.matched.includes(index)) {
    return;
  }
  state.flipped.push(index);
  if (state.flipped.length === 2) {
    setTimeout(checkPair, PAIR_DELAY);
  }
  render();
}

grid.addEventListener("click", (event) => {
  const card = event.target.closest(".card");
  if (card === null) {
    return;
  }
  flipCard(Number(card.dataset.index));
});

render();
