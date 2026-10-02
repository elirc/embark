// Flashcard quiz
// The cards are given and locked. Write your code below the line.
const cards = [
  { front: "How many legs does a spider have?", back: "Eight" },
  { front: "Which gas do plants take in from the air?", back: "Carbon dioxide" },
  { front: "What is the largest planet in our solar system?", back: "Jupiter" },
  { front: "How many sides does a hexagon have?", back: "Six" },
  { front: "What is the closest star to Earth?", back: "The Sun" },
  { front: "Which organ pumps blood around your body?", back: "The heart" },
  { front: "What do bees make from flower nectar?", back: "Honey" },
  { front: "At what temperature does water freeze, in degrees Celsius?", back: "Zero" },
  { front: "How many bones are in an adult human body?", back: "206" },
  { front: "Which force pulls objects towards the ground?", back: "Gravity" },
];

// ---- Your code goes below this line. ----

const cardButton = document.querySelector("#card");
const cardText = document.querySelector("#card-text");
const progressText = document.querySelector("#progress");
const scoreText = document.querySelector("#score");
const timerText = document.querySelector("#timer");
const knewButton = document.querySelector("#knew");
const missedButton = document.querySelector("#missed");
const quizSection = document.querySelector("#quiz");
const finishSection = document.querySelector("#finish");
const finalScore = document.querySelector("#final-score");
const restartButton = document.querySelector("#restart");

const state = {
  index: 0,
  flipped: false,
  score: 0,
  secondsLeft: 60,
  finished: false,
};

let deck = [];
let timerId = null;

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function render() {
  const card = deck[state.index];
  cardText.textContent = state.flipped ? card.back : card.front;
  cardButton.classList.toggle("flipped", state.flipped);
  progressText.textContent = `${state.index + 1} / ${deck.length}`;
  scoreText.textContent = `Score: ${state.score}`;
  timerText.textContent = `Time: ${state.secondsLeft}`;
  knewButton.disabled = !state.flipped;
  missedButton.disabled = !state.flipped;
  quizSection.hidden = state.finished;
  finishSection.hidden = !state.finished;
  finalScore.textContent = `You knew ${state.score} of ${deck.length} cards.`;
}

function flip() {
  if (state.finished) {
    return;
  }
  state.flipped = !state.flipped;
  render();
}

function finish() {
  state.finished = true;
  clearInterval(timerId);
}

function answer(knewIt) {
  if (state.finished) {
    return;
  }
  if (knewIt) {
    state.score += 1;
  }
  if (state.index === deck.length - 1) {
    finish();
  } else {
    state.index += 1;
    state.flipped = false;
  }
  render();
}

function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft === 0) {
    finish();
  }
  render();
}

function startGame() {
  deck = shuffle(cards);
  state.index = 0;
  state.flipped = false;
  state.score = 0;
  state.secondsLeft = 60;
  state.finished = false;
  timerId = setInterval(tick, 1000);
  render();
}

cardButton.addEventListener("click", flip);
knewButton.addEventListener("click", () => answer(true));
missedButton.addEventListener("click", () => answer(false));
restartButton.addEventListener("click", startGame);

document.addEventListener("keydown", (event) => {
  if (event.key === " ") {
    event.preventDefault();
    flip();
  }
});

startGame();
