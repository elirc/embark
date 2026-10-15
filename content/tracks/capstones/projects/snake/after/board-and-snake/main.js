// Snake
// These settings are locked. Build the game below the line.
const SIZE = 20; // the board is SIZE cells wide and SIZE cells tall
const START_SPEED = 200; // milliseconds between moves when a game starts
const SPEED_STEP = 20; // how many milliseconds faster each new level is
const MIN_SPEED = 80; // the snake never moves faster than this
const POINTS_PER_LEVEL = 3; // a new level starts every time the score grows by this much
const BEST_KEY = "snake-best"; // the localStorage key for the high score
// ---- Your code goes below this line. ----

const board = document.querySelector("#board");

// Every game starts with this snake: three cells long, head first, facing right.
const START_SNAKE = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];

// ---- Pure helpers: they only read their arguments and return a new value. ----

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

// ---- The game ----

const state = {
  snake: START_SNAKE,
};

// ---- Drawing: the page is a picture of the state. ----

function render() {
  board.innerHTML = "";
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = x;
      cell.dataset.y = y;
      const spot = { x, y };
      if (state.snake.some((part) => sameCell(part, spot))) {
        cell.classList.add("snake");
      }
      if (sameCell(spot, state.snake[0])) {
        cell.classList.add("head");
      }
      board.append(cell);
    }
  }
}

render();
