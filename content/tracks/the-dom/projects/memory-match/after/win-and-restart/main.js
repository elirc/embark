// Memory match
// The symbols and the delay are given and locked. Write your code below the line.
const SYMBOLS = ["🍎", "🍋", "🍇", "🍒", "🥕", "🌽", "🍄", "🥝"];
const PAIR_DELAY = 800; // how long two cards stay face up before they are compared, in ms

// ---- Your code goes below this line. ----

const grid = document.querySelector("#grid");
const movesText = document.querySelector("#moves");
const timerText = document.querySelector("#timer");
const winPanel = document.querySelector("#win");
const message = document.querySelector("#message");
const restartButton = document.querySelector("#restart");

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
  moves: 0,
  seconds: 0,
};

let timerId = null;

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
  movesText.textContent = `Moves: ${state.moves}`;
  timerText.textContent = `Time: ${state.seconds} s`;
  winPanel.hidden = state.matched.length < state.deck.length;
  message.textContent = `You found all ${SYMBOLS.length} pairs in ${state.moves} moves and ${state.seconds} seconds.`;
}

function tick() {
  state.seconds += 1;
  render();
}

function checkPair() {
  const [first, second] = state.flipped;
  if (state.deck[first] === state.deck[second]) {
    state.matched.push(first, second);
  }
  state.flipped = [];
  if (state.matched.length === state.deck.length) {
    clearInterval(timerId);
  }
  render();
}

function flipCard(index) {
  if (state.flipped.length === 2) {
    return;
  }
  if (state.flipped.includes(index) || state.matched.includes(index)) {
    return;
  }
  if (timerId === null) {
    timerId = setInterval(tick, 1000);
  }
  state.flipped.push(index);
  if (state.flipped.length === 2) {
    state.moves += 1;
    setTimeout(checkPair, PAIR_DELAY);
  }
  render();
}

function startGame() {
  state.deck = shuffle([...SYMBOLS, ...SYMBOLS]);
  state.flipped = [];
  state.matched = [];
  state.moves = 0;
  state.seconds = 0;
  timerId = null;
  render();
}

grid.addEventListener("click", (event) => {
  const card = event.target.closest(".card");
  if (card === null) {
    return;
  }
  flipCard(Number(card.dataset.index));
});

restartButton.addEventListener("click", startGame);

render();
