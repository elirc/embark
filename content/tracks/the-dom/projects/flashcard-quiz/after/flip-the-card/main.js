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

const state = {
  index: 0,
  flipped: false,
  score: 0,
};

function render() {
  const card = cards[state.index];
  cardText.textContent = state.flipped ? card.back : card.front;
  cardButton.classList.toggle("flipped", state.flipped);
  progressText.textContent = `${state.index + 1} / ${cards.length}`;
  scoreText.textContent = `Score: ${state.score}`;
}

function flip() {
  state.flipped = !state.flipped;
  render();
}

cardButton.addEventListener("click", flip);

document.addEventListener("keydown", (event) => {
  if (event.key === " ") {
    event.preventDefault();
    flip();
  }
});

render();
